#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────────────────────
# deploy.sh  —  Un solo comando para GitHub + Vercel
# Uso: GH_TOKEN=xxx VERCEL_TOKEN=xxx bash deploy.sh
# ──────────────────────────────────────────────────────────────────────────────
set -euo pipefail

# ── Colores ──
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
ok()   { echo -e "${GREEN}✓${NC} $1"; }
info() { echo -e "${BLUE}→${NC} $1"; }
warn() { echo -e "${YELLOW}⚠${NC} $1"; }
fail() { echo -e "${RED}✗${NC} $1"; exit 1; }

# ── Tokens requeridos ──
: "${GH_TOKEN:?$(fail 'Falta GH_TOKEN. Obtén el tuyo en: https://github.com/settings/tokens/new')}"
: "${VERCEL_TOKEN:?$(fail 'Falta VERCEL_TOKEN. Obtén el tuyo en: https://vercel.com/account/tokens')}"

REPO_NAME="gestion-personal"
VERCEL_TEAM="therevbvs-projects"   # Tu team slug en Vercel
SUPABASE_URL="https://pyaeesuvkehfurwqozga.supabase.co"
SUPABASE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB5YWVlc3V2a2VoZnVyd3FvemdhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyMDc3OTgsImV4cCI6MjA5NDc4Mzc5OH0.sEChvizFOj6AX0FAJkPzWOv4gomGSWS3e5Gs3MBvHWE"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  🚀  Despliegue: gestion-personal"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ── 1. GitHub: obtener usuario ──
info "Verificando cuenta de GitHub..."
GH_USER=$(curl -sf -H "Authorization: token $GH_TOKEN" \
  https://api.github.com/user | python3 -c "import json,sys; print(json.load(sys.stdin)['login'])")
ok "GitHub: @$GH_USER"

# ── 2. GitHub: crear repositorio ──
info "Creando repositorio $REPO_NAME..."
REPO_URL=$(curl -sf \
  -H "Authorization: token $GH_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"$REPO_NAME\",\"description\":\"Panel de gestión de gastos, tiempos y rutina diaria\",\"private\":false,\"auto_init\":false}" \
  https://api.github.com/user/repos \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['html_url'])" 2>/dev/null \
  || echo "SKIP")

if [[ "$REPO_URL" == "SKIP" ]]; then
  warn "Repositorio ya existe — usando el actual"
  REPO_URL="https://github.com/$GH_USER/$REPO_NAME"
else
  ok "Repositorio creado: $REPO_URL"
fi

REPO_GIT="https://${GH_TOKEN}@github.com/${GH_USER}/${REPO_NAME}.git"

# ── 3. Git push ──
info "Subiendo código a GitHub..."
cd "$(dirname "$0")"
git init -q 2>/dev/null || true
git add -A
git commit -qm "feat: panel de gestión personal y empresarial" 2>/dev/null || true
git branch -M main 2>/dev/null || true
git remote rm origin 2>/dev/null || true
git remote add origin "$REPO_GIT"
git push -qu origin main --force
ok "Código publicado en GitHub"

# ── 4. Vercel: crear proyecto ──
info "Creando proyecto en Vercel..."
VERCEL_RESP=$(curl -sf \
  -H "Authorization: Bearer $VERCEL_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"$REPO_NAME\",
    \"framework\": \"nextjs\",
    \"gitRepository\": {
      \"type\": \"github\",
      \"repo\": \"$GH_USER/$REPO_NAME\"
    },
    \"environmentVariables\": [
      {\"key\":\"NEXT_PUBLIC_SUPABASE_URL\",\"value\":\"$SUPABASE_URL\",\"type\":\"plain\",\"target\":[\"production\",\"preview\",\"development\"]},
      {\"key\":\"NEXT_PUBLIC_SUPABASE_ANON_KEY\",\"value\":\"$SUPABASE_KEY\",\"type\":\"plain\",\"target\":[\"production\",\"preview\",\"development\"]}
    ]
  }" \
  "https://api.vercel.com/v9/projects?teamId=$VERCEL_TEAM")

PROJECT_ID=$(echo "$VERCEL_RESP" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('id','ERROR'))" 2>/dev/null)

if [[ "$PROJECT_ID" == "ERROR" ]] || [[ -z "$PROJECT_ID" ]]; then
  # Project may already exist
  PROJECT_ID=$(curl -sf \
    -H "Authorization: Bearer $VERCEL_TOKEN" \
    "https://api.vercel.com/v9/projects/$REPO_NAME?teamId=$VERCEL_TEAM" \
    | python3 -c "import json,sys; print(json.load(sys.stdin)['id'])" 2>/dev/null || echo "")
fi

ok "Proyecto Vercel listo (ID: $PROJECT_ID)"

# ── 5. Vercel: trigger deployment vía API ──
info "Disparando despliegue en Vercel..."
DEPLOY_RESP=$(curl -sf \
  -H "Authorization: Bearer $VERCEL_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"$REPO_NAME\",
    \"target\": \"production\",
    \"gitSource\": {
      \"type\": \"github\",
      \"repoId\": \"$(curl -sf -H "Authorization: token $GH_TOKEN" https://api.github.com/repos/$GH_USER/$REPO_NAME | python3 -c "import json,sys; print(json.load(sys.stdin)['id'])")\",
      \"ref\": \"main\"
    }
  }" \
  "https://api.vercel.com/v13/deployments?teamId=$VERCEL_TEAM")

DEPLOY_URL=$(echo "$DEPLOY_RESP" | python3 -c "import json,sys; d=json.load(sys.stdin); print('https://'+d.get('url',''))" 2>/dev/null || echo "")
DEPLOY_ID=$(echo "$DEPLOY_RESP" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('id',''))" 2>/dev/null || echo "")

ok "Despliegue iniciado!"

# ── 6. Esperar al deploy ──
if [[ -n "$DEPLOY_ID" ]]; then
  info "Esperando a que termine el build..."
  for i in {1..30}; do
    sleep 10
    STATUS=$(curl -sf \
      -H "Authorization: Bearer $VERCEL_TOKEN" \
      "https://api.vercel.com/v13/deployments/$DEPLOY_ID?teamId=$VERCEL_TEAM" \
      | python3 -c "import json,sys; print(json.load(sys.stdin).get('readyState','UNKNOWN'))" 2>/dev/null || echo "UNKNOWN")
    echo -ne "  Estado: $STATUS (${i}0s)...\r"
    if [[ "$STATUS" == "READY" ]]; then
      echo ""
      ok "¡Build completado!"
      break
    elif [[ "$STATUS" == "ERROR" ]] || [[ "$STATUS" == "CANCELED" ]]; then
      echo ""
      fail "El build falló con estado: $STATUS"
    fi
  done
fi

# ── Resumen final ──
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "  ${GREEN}✅  ¡Despliegue completado!${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo -e "  🌐  App en producción:"
echo -e "      ${BLUE}https://$REPO_NAME.vercel.app${NC}"
echo ""
echo -e "  📦  Repositorio GitHub:"
echo -e "      ${BLUE}$REPO_URL${NC}"
echo ""
echo -e "  🗄️  Supabase Dashboard:"
echo -e "      ${BLUE}https://supabase.com/dashboard/project/pyaeesuvkehfurwqozga${NC}"
echo ""
echo "  Para futuros deploys: git push origin main"
echo ""

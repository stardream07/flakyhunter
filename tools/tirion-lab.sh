#!/usr/bin/env bash
# Ephemeral Linux runner only. All inference stays on loopback.
set -euo pipefail
cd "${RUNNER_TEMP:?}"
curl -fsSL --retry 3 https://raw.githubusercontent.com/tirioncode/tirion/b946053fcb43271d49a7dc316d85addf8b53f1e5/install.sh -o tirion.sh
test "$(git hash-object --no-filters tirion.sh)" = 800c503ef3463dd01ba5017450e34397889c0f44
sh tirion.sh --no-app --no-shell-update
echo "$HOME/.local/bin" >> "$GITHUB_PATH"
"$HOME/.local/bin/tirion" --version
curl -fsSL --retry 3 https://github.com/ollama/ollama/releases/download/v0.40.25/ollama-linux-amd64.tar.zst -o ollama.tar.zst
echo '48dae470e2cf4a5d42d36dcf8a9364facef4bd277bf2a7a5e7518a9991d4ef99  ollama.tar.zst' | sha256sum -c
mkdir ollama
tar --zstd -xf ollama.tar.zst -C ollama
export OLLAMA_HOST=127.0.0.1:11434
OLLAMA_NO_CLOUD=1 ollama/bin/ollama serve > ollama.log 2>&1 </dev/null &
curl --retry 12 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:11434/api/version
ollama/bin/ollama pull qwen2.5-coder:3b 2>pull.log || { tail -c 400 pull.log; exit 1; }
ollama/bin/ollama list
cat > local.toml <<'EOF'
[provider_profiles.ollama]
authentication = { primary = { source = "none" } }
[model_profiles.local]
provider_profile = "ollama"
base_model = "qwen2.5-coder:3b"
[roles]
build = "local"
EOF
echo "TIRION_SETTINGS_PATH=$RUNNER_TEMP/local.toml" >> "$GITHUB_ENV"

#!/bin/bash
# Только встроенный terraform_data и временный локальный backend.
set -eu
binary=$(command -v terraform) || { echo 'Нужен Terraform 1.4+ (1.x)' >&2; exit 127; }
umask 077
work=$(mktemp -d /tmp/academy-tf.XXXXXXXX)
trap 'rm -rf "$work"' EXIT
cd "$work"
tf() {
  env -i PATH="$PATH" HOME="$work" CHECKPOINT_DISABLE=1 TF_INPUT=0 "$binary" "$@"
}
cat > main.tf <<'HCL'
terraform {
  required_version = ">= 1.4, < 2.0"
}

variable "port" {
  type = number
  validation {
    condition     = var.port == floor(var.port) && var.port >= 1 && var.port <= 65535
    error_message = "PORT_OUT_OF_RANGE"
  }
}

resource "terraform_data" "dispatch" {
  input = var.port
}
HCL
tf version
tf init
tf validate
if tf plan -var=port=65536 -no-color >invalid.log 2>&1; then exit 1; fi
grep -F PORT_OUT_OF_RANGE invalid.log
tf plan -var=port=8080 -out=first
tf apply first
test "$(tf state list)" = terraform_data.dispatch
tf show -json > before.json
mkdir service
sed -n '/^resource /,$p' main.tf > service/main.tf
sed '/^resource /,$d' main.tf > root.tmp
mv root.tmp main.tf
cat >> service/main.tf <<'HCL'
variable "port" {
  type = number
}
HCL
cat >> main.tf <<'HCL'
module "service" {
  source = "./service"
  port   = var.port
}

moved {
  from = terraform_data.dispatch
  to   = module.service.terraform_data.dispatch
}
HCL
tf init
tf validate
tf plan -var=port=8080 -out=move
tf show -json move > move.json
python3 - <<'PY'
import json
changes = json.load(open("move.json"))["resource_changes"]
item, = changes
if (item.get("previous_address") != "terraform_data.dispatch"
        or item["address"] != "module.service.terraform_data.dispatch"
        or item["change"]["actions"] != ["no-op"]):
    raise SystemExit("Перенос меняет ресурс или адрес не совпал")
PY
tf apply move
test "$(tf state list)" = module.service.terraform_data.dispatch
tf show -json > after.json
python3 - <<'PY'
import json
def root(name):
    return json.load(open(name))["values"]["root_module"]
old = root("before.json")["resources"][0]["values"]
new = root("after.json")["child_modules"][0]["resources"][0]["values"]
if not old["id"] or old["id"] != new["id"] or new["input"] != 8080:
    raise SystemExit("ID или порт изменился")
PY
tf plan -var=port=8080 -detailed-exitcode

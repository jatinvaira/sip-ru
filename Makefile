.PHONY: pbx-seed pbx-up calld-run calld-build test-stack

pbx-seed:
	cd deploy/asterisk && ./scripts/seed-extensions.sh

pbx-up:
	cd deploy/asterisk && docker compose up -d --build

calld-build:
	cd services/calld && CARGO_TARGET_DIR=target cargo build --release

calld-run:
	cd services/calld && set -a && [ -f .env ] && . ./.env; set +a && CARGO_TARGET_DIR=target cargo run --release

test-stack:
	./scripts/test-stack.sh

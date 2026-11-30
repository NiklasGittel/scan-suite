include ../.env
export

.PHONY: build test seed migrate

build:
	go build -o bin/ ./cmd/...

test:
	go test ./...

seed:
	go run ./cmd/seed

migrate:
	go tool goose up
include ../.env
export

.PHONY: build test seed migrate

build:
	go build -o bin/ ./cmd/...

test:
	go test ./...

seed:
	go run ./cmd/seed

api:
	go run ./cmd/api

migrate:
	go tool goose up

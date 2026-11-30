-- +goose Up
-- Built-in scanners are reference data the workers rely on, so they ship with the schema.
INSERT INTO scanners (slug, name) VALUES ('pagespeed', 'PageSpeed Insights')
ON CONFLICT (slug) DO NOTHING;

-- +goose Down
DELETE FROM scanners WHERE slug = 'pagespeed';

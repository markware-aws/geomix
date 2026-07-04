# API deployment — Lambda Function URL + CloudFront (`api.geomix.gr`)

GeoMix serves the Greece GeoGuessr API through **CloudFront** in front of a **Lambda Function URL**. There is no API Gateway.

```
Browser  →  CloudFront (api.geomix.gr)  →  Lambda Function URL  →  Express (serverless-http)
Frontend (geomix.gr)  →  NEXT_PUBLIC_API_URL=https://api.geomix.gr/api/v1
```

---

## Prerequisites

- AWS CLI configured (`aws sts get-caller-identity`)
- Supabase Postgres with PostGIS (run `backend/prisma/migrations` via `prisma migrate deploy`)
- Route53 hosted zone for `geomix.gr` (or your DNS provider)
- ACM ability to request certificates in **us-east-1** (required for CloudFront)

---

## 1. Configure and provision AWS resources

```bash
cd backend
cp scripts/aws/config.env.example scripts/aws/config.env
```

Edit `scripts/aws/config.env`:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Supabase **pooler** URL (port 6543, `?pgbouncer=true`) |
| `DIRECT_URL` | Supabase direct URL (port 5432) for migrations |
| `S3_BUCKET` | Globally unique bucket name for location photos |
| `CORS_ORIGIN` | `https://geomix.gr,http://localhost:3000` |
| `API_DOMAIN` | `api.geomix.gr` |

Provision S3, IAM, Lambda, and Function URL:

```bash
npm run aws:provision
```

Note the **CloudFront origin domain** printed at the end (e.g. `abc123.lambda-url.eu-central-1.on.aws`).

Upload photos and seed the database:

```bash
aws s3 cp ./photos/ s3://YOUR_BUCKET/greece/ --recursive
npm run seed:locations   # against Supabase, or docker postgres locally
```

Deploy code-only updates later:

```bash
npm run aws:deploy
```

Print CloudFront settings anytime:

```bash
bash scripts/aws/print-cloudfront-config.sh
```

---

## 2. ACM certificate (us-east-1)

CloudFront requires the certificate in **N. Virginia (us-east-1)**, even if Lambda runs in `eu-central-1`.

```bash
aws acm request-certificate \
  --region us-east-1 \
  --domain-name api.geomix.gr \
  --validation-method DNS
```

Add the CNAME validation record Route53 gives you. Wait until status is **Issued**:

```bash
aws acm describe-certificate \
  --region us-east-1 \
  --certificate-arn arn:aws:acm:us-east-1:ACCOUNT:certificate/ID \
  --query Certificate.Status
```

---

## 3. CloudFront distribution

Create a **separate** distribution for the API (do not reuse the static `geomix.gr` S3 distribution).

### Origin

| Setting | Value |
|---------|-------|
| Origin domain | Lambda URL hostname from `print-cloudfront-config.sh` (no `https://`) |
| Origin path | *(empty)* |
| Protocol | HTTPS only |
| Minimum origin TLS | TLSv1.2 |

### Default cache behavior

| Setting | Value |
|---------|-------|
| Viewer protocol policy | Redirect HTTP to HTTPS |
| Allowed HTTP methods | GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE |
| Cache policy | **CachingDisabled** |
| Origin request policy | **AllViewerExceptHostHeader** |

`AllViewerExceptHostHeader` is required: the browser sends `Host: api.geomix.gr`, but the Lambda Function URL expects its own `*.lambda-url.*.on.aws` hostname.

### Settings

| Setting | Value |
|---------|-------|
| Alternate domain name (CNAME) | `api.geomix.gr` |
| Custom SSL certificate | ACM cert from step 2 (us-east-1) |
| Price class | Use only North America and Europe (optional) |

Save the distribution. Initial deploy takes a few minutes.

---

## 4. DNS (Route53)

Create an **A record** (alias) or **CNAME** for `api.geomix.gr` pointing to the CloudFront distribution domain (`d111111abcdef8.cloudfront.net`).

Route53 alias example (console): Record type **A**, Alias **Yes**, target = CloudFront distribution.

Verify:

```bash
curl -s https://api.geomix.gr/api/v1/health
# {"ok":true}
```

---

## 5. Frontend configuration

Set when building the static site:

```env
NEXT_PUBLIC_API_URL=https://api.geomix.gr/api/v1
```

Rebuild and deploy the frontend to S3/CloudFront as usual.

Local development against the deployed API:

```env
NEXT_PUBLIC_API_URL=https://api.geomix.gr/api/v1
```

Or against local Docker backend:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
```

---

## 6. Local backend (Docker)

For local development without AWS:

```bash
cd backend
cp .env.docker.example .env.docker
npm run docker:up
npm run docker:seed
```

API runs at `http://localhost:4000/api/v1`. S3 presigned URLs still need AWS credentials in `.env.docker`.

---

## 7. Troubleshooting

| Symptom | Fix |
|---------|-----|
| `403` from CloudFront | Check origin request policy strips Host header; verify Function URL exists |
| CORS errors in browser | Ensure `CORS_ORIGIN` on Lambda includes `https://geomix.gr`; redeploy with `provision.sh` |
| `502` from CloudFront | Lambda timeout/error — check CloudWatch logs for `geomix-api` |
| Health works on Lambda URL but not CloudFront | Origin domain typo or wrong cache/origin policy |
| Prisma errors on cold start | Use Supabase pooler URL; run migrations separately |

Direct Lambda URL (bypass CloudFront, debugging):

```bash
aws lambda get-function-url-config \
  --function-name geomix-api \
  --query FunctionUrl --output text
curl "$(aws lambda get-function-url-config --function-name geomix-api --query FunctionUrl --output text)api/v1/health"
```

---

## 8. Tear down

```bash
bash scripts/aws/destroy.sh
```

This removes Lambda (and Function URL), IAM role, and S3 bucket. Delete the CloudFront distribution and ACM certificate manually in the console if no longer needed.

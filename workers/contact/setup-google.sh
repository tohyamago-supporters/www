#!/usr/bin/env bash
# 問い合わせフォームの Worker が、鍵なし (Workload Identity 連携) で Gmail から
# 送信できるように Google Cloud を設定する。Cloud Shell で一度だけ実行する。
#
#   bash setup-google.sh <プロジェクトID> <CloudflareアカウントID> <Worker ID>
set -euo pipefail

if [ $# -ne 3 ]; then
  echo "使い方: bash $0 <プロジェクトID> <CloudflareアカウントID> <Worker ID>" >&2
  exit 1
fi
project=$1 account=$2 worker=$3
email="contact-form@${project}.iam.gserviceaccount.com"

gcloud services enable iam.googleapis.com sts.googleapis.com \
  iamcredentials.googleapis.com gmail.googleapis.com --project="$project"

gcloud iam workload-identity-pools create workers --project="$project" \
  --location=global --display-name="Cloudflare Workers"
# 本番にデプロイされた、この Worker だけを信頼する
gcloud iam workload-identity-pools providers create-oidc cloudflare \
  --project="$project" --location=global --workload-identity-pool=workers \
  --issuer-uri="https://oidc.cloudflare.com/accounts/${account}/federated" \
  --attribute-mapping="google.subject=assertion.sub" \
  --attribute-condition="assertion.sub == 'worker:${worker}' && assertion.execution == 'deployed'"

gcloud iam service-accounts create contact-form --project="$project" \
  --display-name="問い合わせフォーム"
number=$(gcloud projects describe "$project" --format='value(projectNumber)')
pool="projects/${number}/locations/global/workloadIdentityPools/workers"
gcloud iam service-accounts add-iam-policy-binding "$email" --project="$project" \
  --role=roles/iam.serviceAccountTokenCreator \
  --member="principal://iam.googleapis.com/${pool}/subject/worker:${worker}"

echo
echo "workload_identity_provider: ${pool}/providers/cloudflare"
echo "service_account: ${email}"
echo "クライアント ID: $(gcloud iam service-accounts describe "$email" \
  --project="$project" --format='value(oauth2ClientId)')"
echo "スコープ: https://www.googleapis.com/auth/gmail.send"

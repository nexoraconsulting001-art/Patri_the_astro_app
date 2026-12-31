# Patri web build, served by nginx. Multi-arch: builds on the Arm (aarch64) personal-vm too.

# ---- build the static web app ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Feature switches are read at build time (see src/config/features.ts). Defaults: off.
ARG EXPO_PUBLIC_ENABLE_PHONE_OTP=false
ARG EXPO_PUBLIC_ENABLE_APPLE_SIGNIN=false
ARG EXPO_PUBLIC_ENGINE_URL=
ARG EXPO_PUBLIC_ACCOUNTS=false
ENV EXPO_PUBLIC_ENABLE_PHONE_OTP=$EXPO_PUBLIC_ENABLE_PHONE_OTP \
    EXPO_PUBLIC_ENABLE_APPLE_SIGNIN=$EXPO_PUBLIC_ENABLE_APPLE_SIGNIN \
    EXPO_PUBLIC_ENGINE_URL=$EXPO_PUBLIC_ENGINE_URL \
    EXPO_PUBLIC_ACCOUNTS=$EXPO_PUBLIC_ACCOUNTS \
    CI=1 EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1
RUN npx expo export --platform web

# ---- serve it ----
FROM nginx:1.27-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/health || exit 1

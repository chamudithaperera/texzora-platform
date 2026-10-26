FROM node:22-alpine AS build
WORKDIR /app
COPY . .
RUN npm ci
ARG APP
ARG API_INTERNAL_URL
ENV API_INTERNAL_URL=$API_INTERNAL_URL
RUN npm run build --workspace=@texzora/$APP
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ARG APP
ENV APP=$APP
COPY --from=build --chown=node:node /app /app
USER node
CMD ["sh", "-c", "exec npm run start --workspace=@texzora/$APP"]

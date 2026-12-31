FROM node:22-alpine AS build
WORKDIR /opt/nereid
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm test && npm prune --omit=dev
FROM node:22-alpine
RUN apk upgrade --no-cache && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
ARG RELEASE_ID=local
ENV RELEASE_ID=$RELEASE_ID
WORKDIR /opt/nereid
COPY --from=build /opt/nereid/node_modules node_modules
COPY --from=build /opt/nereid/dist dist
COPY --from=build /opt/nereid/public public
COPY data data
COPY ops/*.sql ops/
ENV HOST=0.0.0.0
USER node
EXPOSE 3000
CMD ["node","dist/main.js"]

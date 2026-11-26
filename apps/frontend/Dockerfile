FROM node:22-alpine AS dependencies
WORKDIR /codeken/apps/frontend
COPY package.json package-lock.json ./
RUN npm ci

FROM dependencies AS development
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

FROM development AS build
RUN npm run build

FROM node:22-alpine AS production
WORKDIR /codeken/apps/frontend
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
COPY --from=build --chown=node:node /codeken/apps/frontend/.next/standalone ./
COPY --from=build --chown=node:node /codeken/apps/frontend/.next/static ./.next/static
COPY --from=build --chown=node:node /codeken/apps/frontend/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]

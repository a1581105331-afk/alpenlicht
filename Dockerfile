FROM node:24-alpine

WORKDIR /opt/alpenlicht
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    DATA_DIR=/var/lib/alpenlicht
RUN mkdir -p /var/lib/alpenlicht && chown node:node /var/lib/alpenlicht
COPY server.mjs manage.mjs ./
COPY server/*.mjs ./server/
COPY src/shared/ski.js src/shared/snow-flight.js ./src/shared/
COPY dist/ ./dist/
USER node
EXPOSE 8787
CMD ["node", "server.mjs"]

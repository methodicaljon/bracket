FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN --mount=type=secret,id=build_ca,target=/run/secrets/build_ca \
    if [ -f /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi; \
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY artwork/ artwork/
COPY server/src/ server/src/
COPY index.html config.js studio.js studio.css manrope.woff2 Manrope-LICENSE.txt icon-*.png manifest.webmanifest sw.js ./
RUN chmod -R a+rX server artwork && chmod 644 *.js *.html *.woff2 *.webmanifest *.png *.css *.txt package*.json
USER node
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
CMD ["node","server/src/index.js"]

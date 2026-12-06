FROM node:22-bookworm-slim AS stockfish

ARG STOCKFISH_SHA256=9defc0d4e55d49c65a6d042f3e571a39fcea499ade6dbe741b53b8c65e03611f

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && curl -fsSL --retry 3 \
        https://github.com/official-stockfish/Stockfish/releases/download/sf_19/stockfish-linux-x86-64-universal.tar.gz \
        -o /tmp/stockfish.tar.gz \
    && echo "${STOCKFISH_SHA256}  /tmp/stockfish.tar.gz" | sha256sum --check \
    && tar -xzf /tmp/stockfish.tar.gz -C /opt \
    && chmod 0755 /opt/stockfish/stockfish-linux-x86-64-universal \
    && rm /tmp/stockfish.tar.gz

FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates libstdc++6 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=stockfish /opt/stockfish /opt/stockfish
COPY package.json package-lock.json ./

RUN npm ci --omit=dev

COPY src ./src

ENV NODE_ENV=production
ENV STOCKFISH_PATH=/opt/stockfish/stockfish-linux-x86-64-universal

CMD ["npm", "start"]

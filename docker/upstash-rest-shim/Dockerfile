# الغرض: صورةُ محوّلِ Upstash REST — مستقلّةٌ عن workspace المستودع، بحزمةِ ioredis
#   خاصّةٍ بها، فلا تُضافُ إلى bun.lock الرئيسي ولا يطالها حارسُ انحرافِ البيئة.
# ينتمي إلى: docker/upstash-rest-shim
FROM oven/bun:1.5.0@sha256:01967713f1169462f5d7a800801b3371a1061262bb44b9425a9049cee5d8eed8
WORKDIR /shim

COPY package.json ./
RUN bun install

COPY shim.ts token.ts ./

ENV NODE_ENV=production
EXPOSE 8081
CMD ["bun", "run", "shim.ts"]

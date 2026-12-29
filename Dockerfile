FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node bin bin
COPY --chown=node:node lib lib
COPY --chown=node:node web/dist web/dist
COPY --chown=node:node examples examples
RUN mkdir -p /data && chown node:node /data
USER node
ENV SECT_HOST=0.0.0.0 SECT_DATA=/data PORT=4173
EXPOSE 4173
CMD ["node","bin/sect.js","studio"]

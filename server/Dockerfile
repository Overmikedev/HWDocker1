FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY index.js ./
ENV PORT=3000 UPLOAD_DIR=/app/uploads DATA_DIR=/app/data
RUN mkdir -p /app/uploads /app/data && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["npm", "start"]

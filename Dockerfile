FROM node:24-slim
WORKDIR /app
# 동영상 대표 그림을 뽑고, 브라우저가 못 여는 형식을 MP4로 바꾼다
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production DATA_DIR=/data
EXPOSE 3000
CMD ["npm", "run", "serve"]

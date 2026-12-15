FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv make g++ ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt ./
RUN python3 -m venv /opt/py && /opt/py/bin/pip install --no-cache-dir -r requirements.txt && echo '{"rows":[{"user":1,"skill":"1","correct":1}]}' > /tmp/t.json
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
# pyBKT haqiqatan ishlashi yig'ish paytida tekshiriladi: ishlamasa, yangi versiya chiqmaydi
RUN /opt/py/bin/python bkt.py < /tmp/t.json && node -e "new (require('better-sqlite3'))(':memory:')"
ENV PYTHON=/opt/py/bin/python NODE_ENV=production
CMD ["node", "server.js"]

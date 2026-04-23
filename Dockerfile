FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install --production

# Copy application code
COPY . .

# Expose the standard Locus port
EXPOSE 8080

CMD ["node", "server.js"]

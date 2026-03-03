FROM node:18-alpine

WORKDIR /app

# Create output directory for export files
RUN mkdir -p /app/output

COPY package*.json ./
RUN npm install

COPY . .

# Build TypeScript
RUN npm run build

EXPOSE 8080

CMD ["npm", "start"]
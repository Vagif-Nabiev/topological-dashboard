FROM node:18-alpine
WORKDIR /app

# Copy package files
COPY package.json ./

# Install dependencies inside the container
RUN npm install

# Expose Vite's default port
EXPOSE 5173

# Run the dev server
CMD ["npm", "run", "dev"]

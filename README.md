# Vivasayi Connect (விவசாயி கனெக்ட்)

Smart Agricultural Market Price & Farmer Support Platform designed to help farmers check verified market prices, compare markets, track price changes, and access information easily in Tamil with large photographs and voice assistance.

## Folder Structure

```text
market/
├── client/          # React.js + Vite + Tailwind CSS frontend
├── server/          # Node.js + Express.js + Mongoose + Socket.IO backend
├── package.json     # Root helper scripts
└── README.md
```

## Quick Start (Phase 1)

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Copy environment templates (do not commit `.env` files):
   - Copy `server/.env.example` to `server/.env`
   - Copy `client/.env.example` to `client/.env`
3. Start the backend server (Terminal 1):
   ```bash
   npm run dev:server
   ```
4. Start the frontend app (Terminal 2):
   ```bash
   npm run dev:client
   ```
5. Open `http://localhost:5173` in your browser.
   - Backend health check: `http://localhost:5000/api/health`

## Official Data Source Policy

Vivasayi Connect never invents or fakes market prices. Official Indian agricultural market prices from **AGMARKNET** are accessed through the Government Open Data Platform (**data.gov.in**) REST API, which requires a free personal API key (`DATA_GOV_IN_API_KEY` in `server/.env`).

When verified price data is unavailable for a crop, market, or quality grade, the app explicitly displays that the data is unavailable.

## Development Phases

1. Project setup and folder structure *(Complete)*
2. Homepage and responsive UI
3. Crop images and crop details pages
4. Backend and MongoDB integration
5. Market-price APIs and data validation
6. Automatic update scheduler
7. Price history and market comparison
8. Tamil language and voice assistance
9. Profit calculator and admin dashboard
10. Testing, security and deployment


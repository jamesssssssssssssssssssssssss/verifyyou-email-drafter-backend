# VerifyYou Email Drafter Backend

Express.js API server for the VerifyYou Email Drafter Chrome Extension.

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your API keys

# Start development server
npm run dev
```

## API Endpoints

### Main Endpoints

#### `POST /api/draft`
Generate email draft in David Graham's voice.

**Request Body:**
```json
{
  "threadId": "gmail-thread-id",
  "recipientEmail": "contact@example.com",
  "threadContent": "optional-pre-extracted-thread",
  "userGuidance": "optional-user-input",
  "composeSituation": "reply|forward|new",
  "gmailAccessToken": "gmail-oauth-token",
  "isRegenerate": false
}
```

**Response:**
```json
{
  "draft": "Email body content...",
  "confidence": "high|medium|low",
  "context": {
    "attioFound": true,
    "dealStage": "Proposal / Contracting",
    "enrichmentLevel": "full",
    "dataSourcesUsed": ["attio", "gmail_thread", "web_research"],
    "contactName": "John Doe",
    "company": "Example Corp"
  },
  "metadata": {
    "requestId": "abc123",
    "processingTimeMs": 2500,
    "modelUsed": "claude-sonnet-4-20250514",
    "promptLength": 3000,
    "draftLength": 500
  }
}
```

#### `POST /api/enrich`
Contact enrichment (for testing/debugging).

**Request Body:**
```json
{
  "email": "contact@example.com",
  "includeResearch": true
}
```

### Utility Endpoints

#### `GET /api/health`
Health check endpoint.

#### `GET /api/test/env`
Check environment variable configuration.

#### `GET /api/test/attio?email=test@example.com`
Test Attio API connection.

#### `GET /api/test/claude`
Test Claude API connection.

#### `GET /api/test/draft-context?email=test@example.com`
Test draft context inference and confidence calculation.

## Environment Variables

Copy `.env.example` to `.env` and configure:

```env
# Required
ANTHROPIC_API_KEY=your_anthropic_api_key
ATTIO_API_KEY=your_attio_api_key
GMAIL_CLIENT_ID=your_gmail_client_id

# Optional
SERP_API_KEY=your_serp_api_key
PORT=3001
NODE_ENV=development
CORS_ORIGINS=http://localhost:3000,chrome-extension://your-extension-id
```

## Rate Limiting

- Draft endpoint: 10 requests per minute per IP
- Other endpoints: 30 requests per minute per IP

## Architecture

### Core Components

- **Draft API** (`api/draft.ts`) - Main orchestration endpoint
- **Prompt Assembly** (`lib/prompt.ts`) - Enhanced prompt building with confidence calculation
- **Voice Profile** (`lib/voice-profile.ts`) - David Graham's voice patterns and guidance
- **Attio Client** (`lib/attio.ts`) - CRM integration with fallback strategies
- **Gmail Client** (`lib/gmail.ts`) - Email thread fetching and parsing
- **Research Client** (`lib/research.ts`) - Web research for sparse data enrichment

### Data Flow

1. **Request Validation** - Validate required fields
2. **Parallel Enrichment** - Fetch from Attio, Gmail thread, conversation history
3. **Smart Research** - Conditional web research for sparse data
4. **Deal Stage Inference** - Intelligent stage detection from context
5. **Enhanced Prompt Assembly** - Dynamic prompt building with voice profile
6. **Claude API** - Email generation with latest model
7. **Confidence Calculation** - Multi-factor scoring algorithm
8. **Structured Response** - Rich metadata for UI enhancement

### Error Handling

- Graceful fallbacks for all external API failures
- Specific error codes for different failure types
- Request tracking with unique IDs
- Comprehensive logging for debugging

## Development

```bash
# Development with auto-reload
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Clean build artifacts
npm run clean
```

## Integration

This backend is designed to work with the VerifyYou Email Drafter Chrome Extension. The extension communicates with these endpoints to provide AI-powered email drafting directly in Gmail.

For Chrome Extension integration, see the `/extension` directory in the parent project.
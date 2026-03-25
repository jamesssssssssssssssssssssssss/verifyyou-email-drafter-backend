// VerifyYou Email Drafter - Express Server
// Main server that handles all API endpoints

// Load environment variables FIRST before any imports
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { generateDraft } from './draft';
import { enrichContact } from './enrich';

const app = express();
const PORT = process.env.PORT || 3001;

// CORS configuration — allow Chrome extension origins
const corsOrigins = process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'];
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. server-to-server)
    if (!origin) return callback(null, true);
    // Allow any chrome-extension:// origin
    if (origin.startsWith('chrome-extension://')) return callback(null, true);
    // Allow configured origins
    if (corsOrigins.includes(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

// Rate limiting
const draftLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute per IP
  message: {
    error: 'Too many draft requests from this IP, please try again in a minute',
    retryAfter: 60
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const generalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute per IP
  message: {
    error: 'Too many requests from this IP, please try again in a minute',
    retryAfter: 60
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Apply rate limiting
app.use('/api/draft', draftLimiter);
app.use('/api/', generalLimiter);

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  });
});

// Main draft generation endpoint
app.post('/api/draft', generateDraft);

// Contact enrichment endpoint (for testing/debugging)
app.post('/api/enrich', enrichContact);

// Additional utility endpoints
app.get('/api/test/draft-context', async (req, res) => {
  try {
    const { email } = req.query;
    if (!email || typeof email !== 'string') {
      res.status(400).json({ error: 'Missing email parameter' });
      return;
    }

    const { AttioClient } = await import('../lib/attio');
    const {
      calculateConfidence,
      inferDealStage,
      getDraftContextSummary
    } = await import('../lib/prompt');

    const attioClient = new AttioClient(process.env.ATTIO_API_KEY!);
    const contact = await attioClient.enrichContact(email);

    const mockDraftRequest = {
      threadSummary: 'Test email thread',
      recipientEmail: email,
      composeSituation: 'reply' as const
    };

    const dealStage = inferDealStage(contact, mockDraftRequest.threadSummary);
    const confidence = calculateConfidence(mockDraftRequest, contact);
    const contextSummary = getDraftContextSummary(mockDraftRequest, contact);

    res.json({
      email,
      contact: {
        name: contact.name,
        company: contact.companyName,
        enrichmentLevel: contact.enrichmentLevel
      },
      dealStage,
      confidence,
      contextSummary,
      success: true
    });

  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Context test failed',
      success: false
    });
  }
});

// Test endpoints for development
app.get('/api/test/env', (req, res) => {
  res.json({
    hasAnthropicKey: !!process.env.ANTHROPIC_API_KEY,
    hasAttioKey: !!process.env.ATTIO_API_KEY,
    hasSerpKey: !!process.env.SERP_API_KEY,
    hasGmailClientId: !!process.env.GMAIL_CLIENT_ID,
    nodeEnv: process.env.NODE_ENV
  });
});

app.get('/api/test/attio', async (req, res) => {
  try {
    if (!process.env.ATTIO_API_KEY) {
      res.status(400).json({ error: 'ATTIO_API_KEY not configured' });
      return;
    }

    const { AttioClient } = await import('../lib/attio');
    const client = new AttioClient(process.env.ATTIO_API_KEY);

    // Test with a placeholder email
    const testEmail = req.query.email as string || 'test@example.com';
    const result = await client.enrichContact(testEmail);

    res.json({
      testEmail,
      enrichmentLevel: result.enrichmentLevel,
      success: true
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Attio test failed',
      success: false
    });
  }
});

app.get('/api/test/claude', async (req, res) => {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      res.status(400).json({ error: 'ANTHROPIC_API_KEY not configured' });
      return;
    }

    const Anthropic = await import('@anthropic-ai/sdk');
    const anthropic = new Anthropic.default({
      apiKey: process.env.ANTHROPIC_API_KEY
    });

    const testPrompt = 'Hello! Please respond with "Claude API is working correctly."';

    const response = await anthropic.messages.create({
      model: 'claude-opus-4-20250514',
      max_tokens: 100,
      messages: [{ role: 'user', content: testPrompt }]
    });

    const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '';

    res.json({
      model: 'claude-opus-4-20250514',
      testPrompt,
      response: responseText,
      success: true
    });

  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Claude API test failed',
      success: false
    });
  }
});

// Error handling middleware
app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Server error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    path: req.path
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 VerifyYou Email Drafter Backend`);
  console.log(`📍 Server running on port ${PORT}`);
  console.log(`🌐 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔑 Environment check: http://localhost:${PORT}/api/test/env`);
  console.log(`📧 Draft endpoint: POST http://localhost:${PORT}/api/draft`);
  console.log(`🔍 Enrich endpoint: POST http://localhost:${PORT}/api/enrich`);
  console.log(`\n🧪 Test endpoints:`);
  console.log(`   Attio: http://localhost:${PORT}/api/test/attio`);
  console.log(`   Claude: http://localhost:${PORT}/api/test/claude`);
  console.log(`   Context: http://localhost:${PORT}/api/test/draft-context?email=test@example.com`);

  // Check environment variables
  const missingVars = [];
  if (!process.env.ANTHROPIC_API_KEY) missingVars.push('ANTHROPIC_API_KEY');
  if (!process.env.ATTIO_API_KEY) missingVars.push('ATTIO_API_KEY');
  if (!process.env.GMAIL_CLIENT_ID) missingVars.push('GMAIL_CLIENT_ID');

  if (missingVars.length > 0) {
    console.warn(`⚠️  Missing environment variables: ${missingVars.join(', ')}`);
    console.warn('📄 Copy .env.example to .env and fill in your API keys');
  } else {
    console.log('✅ All required environment variables configured');
  }

  console.log('\nReady for Chrome Extension connections!\n');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down server gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n👋 Server terminated gracefully');
  process.exit(0);
});
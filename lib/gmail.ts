// VerifyYou Email Drafter - Gmail API Client
// Fetches email thread context using Gmail API

import fetch from 'node-fetch';

export interface GmailThread {
  threadId: string;
  subject: string;
  messages: {
    id: string;
    from: string;
    fromEmail: string;
    to: string[];
    cc: string[];
    date: string;
    bodyPlain: string;
    bodySnippet: string; // first 500 chars
  }[];
  latestMessage: string; // the message ID that needs a reply
}

export interface GmailMessage {
  id: string;
  threadId: string;
  payload: {
    headers: Array<{ name: string; value: string }>;
    body?: { data?: string };
    parts?: Array<{
      mimeType: string;
      body?: { data?: string };
      parts?: any[];
    }>;
  };
  snippet: string;
}

export class GmailClient {
  private accessToken: string;
  private baseUrl = 'https://gmail.googleapis.com/gmail/v1/users/me';

  constructor(accessToken: string) {
    this.accessToken = accessToken;
  }

  private async request(endpoint: string): Promise<any> {
    const url = `${this.baseUrl}${endpoint}`;

    try {
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Gmail API error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.warn(`Gmail request failed for ${endpoint}:`, error);
      throw error;
    }
  }

  async getThread(threadId: string): Promise<GmailThread | null> {
    try {
      console.log(`Fetching Gmail thread: ${threadId}`);

      const threadData = await this.request(`/threads/${threadId}?format=full`);

      if (!threadData || !threadData.messages) {
        return null;
      }

      const messages = threadData.messages.map((msg: GmailMessage) => {
        const headers = msg.payload.headers || [];
        const getHeader = (name: string) =>
          headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || '';

        return {
          id: msg.id,
          from: getHeader('From'),
          fromEmail: this.extractEmailAddress(getHeader('From')),
          to: this.parseEmailList(getHeader('To')),
          cc: this.parseEmailList(getHeader('Cc')),
          date: getHeader('Date'),
          bodyPlain: this.extractPlainTextBody(msg.payload),
          bodySnippet: this.truncateText(this.extractPlainTextBody(msg.payload), 500)
        };
      });

      // Find subject from first message
      const firstMessageHeaders = threadData.messages[0]?.payload?.headers || [];
      const subject = firstMessageHeaders.find((h: any) => h.name?.toLowerCase() === 'subject')?.value || 'No Subject';

      return {
        threadId,
        subject,
        messages,
        latestMessage: messages[messages.length - 1]?.id || ''
      };

    } catch (error) {
      console.warn(`Failed to fetch Gmail thread ${threadId}:`, error);
      return null;
    }
  }

  async getRecentConversations(email: string, limit: number = 5): Promise<GmailThread[]> {
    try {
      console.log(`Fetching recent conversations with: ${email}`);

      // Search for messages from or to this email
      const query = `from:${email} OR to:${email}`;
      const searchResponse = await this.request(`/messages?q=${encodeURIComponent(query)}&maxResults=${limit * 2}`);

      if (!searchResponse.messages) {
        return [];
      }

      // Group messages by thread ID
      const threadIds = [...new Set(searchResponse.messages.map((msg: any) => msg.threadId))];
      const limitedThreadIds = threadIds.slice(0, limit);

      // Fetch each thread
      const threads: GmailThread[] = [];
      for (const threadId of limitedThreadIds) {
        const thread = await this.getThread(threadId as string);
        if (thread) {
          threads.push(thread);
        }
      }

      return threads;

    } catch (error) {
      console.warn(`Failed to fetch recent conversations for ${email}:`, error);
      return [];
    }
  }

  summarizeThread(thread: GmailThread): string {
    const parts: string[] = [];

    parts.push(`THREAD: ${thread.subject}`);
    parts.push(`${thread.messages.length} messages in thread\n`);

    thread.messages.forEach((msg, index) => {
      const date = new Date(msg.date).toLocaleDateString();
      const isLatest = index === thread.messages.length - 1;
      const marker = isLatest ? '→ [NEEDS REPLY]' : '';

      parts.push(`${index + 1}. FROM: ${msg.from} (${date}) ${marker}`);
      parts.push(`   CONTENT: ${msg.bodySnippet}`);

      if (index < thread.messages.length - 1) {
        parts.push(''); // blank line between messages
      }
    });

    return parts.join('\n');
  }

  extractEmailAddress(headerValue: string): string {
    if (!headerValue) return '';

    // Extract email from "Name <email@domain.com>" format
    const emailMatch = headerValue.match(/<([^>]+)>/);
    if (emailMatch) {
      return emailMatch[1];
    }

    // If no brackets, assume the whole thing is an email
    const simpleEmailMatch = headerValue.match(/\S+@\S+\.\S+/);
    return simpleEmailMatch ? simpleEmailMatch[0] : headerValue;
  }

  private parseEmailList(headerValue: string): string[] {
    if (!headerValue) return [];

    return headerValue
      .split(',')
      .map(email => this.extractEmailAddress(email.trim()))
      .filter(email => email);
  }

  private extractPlainTextBody(payload: any): string {
    try {
      // Try to find plain text part
      const textPart = this.findTextPart(payload, 'text/plain');
      if (textPart?.body?.data) {
        return this.decodeBase64(textPart.body.data);
      }

      // Fallback to HTML and strip tags
      const htmlPart = this.findTextPart(payload, 'text/html');
      if (htmlPart?.body?.data) {
        const html = this.decodeBase64(htmlPart.body.data);
        return this.stripHtmlTags(html);
      }

      // Fallback to direct body data
      if (payload.body?.data) {
        return this.decodeBase64(payload.body.data);
      }

      return '';
    } catch (error) {
      console.warn('Failed to extract email body:', error);
      return '';
    }
  }

  private findTextPart(payload: any, mimeType: string): any {
    if (payload.mimeType === mimeType) {
      return payload;
    }

    if (payload.parts) {
      for (const part of payload.parts) {
        const found = this.findTextPart(part, mimeType);
        if (found) return found;
      }
    }

    return null;
  }

  private decodeBase64(data: string): string {
    try {
      // Gmail uses URL-safe base64
      const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
      return Buffer.from(base64, 'base64').toString('utf-8');
    } catch (error) {
      console.warn('Failed to decode base64 data:', error);
      return '';
    }
  }

  private stripHtmlTags(html: string): string {
    return html
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/&nbsp;/g, ' ') // Replace HTML entities
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  private truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  }
}
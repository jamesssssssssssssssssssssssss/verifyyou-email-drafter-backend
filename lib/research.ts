// VerifyYou Email Drafter - Web Research Client
// Lightweight web research to supplement CRM data using SerpAPI

import fetch from 'node-fetch';
import { EnrichedContact } from './attio';

export interface PersonResearch {
  name?: string;
  likelyTitle?: string;
  likelyCompany?: string;
  linkedinUrl?: string;
  snippets: string[]; // top 3 search result snippets
}

export interface CompanyResearch {
  domain: string;
  description?: string;
  industry?: string;
  recentNews?: string[];
  snippets: string[];
}

export interface SerpApiResult {
  organic_results?: Array<{
    title: string;
    link: string;
    snippet: string;
  }>;
  news_results?: Array<{
    title: string;
    link: string;
    snippet: string;
    date: string;
  }>;
}

export class ResearchClient {
  private serpApiKey?: string;
  private baseUrl = 'https://serpapi.com/search';

  constructor(serpApiKey?: string) {
    this.serpApiKey = serpApiKey;
  }

  private async serpSearch(query: string, options: any = {}): Promise<SerpApiResult> {
    if (!this.serpApiKey) {
      console.warn('SerpAPI key not configured, skipping web research');
      return { organic_results: [] };
    }

    try {
      const params = new URLSearchParams({
        q: query,
        engine: 'google',
        api_key: this.serpApiKey,
        num: '3', // Limit to top 3 results
        ...options
      });

      const response = await fetch(`${this.baseUrl}?${params}`);

      if (!response.ok) {
        throw new Error(`SerpAPI error: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.warn(`SerpAPI search failed for query "${query}":`, error);
      return { organic_results: [] };
    }
  }

  async researchPerson(name: string, company?: string): Promise<PersonResearch> {
    if (!name) {
      return { snippets: [] };
    }

    try {
      console.log(`Researching person: ${name}${company ? ` at ${company}` : ''}`);

      // Build search query
      const query = company ? `"${name}" "${company}"` : `"${name}"`;

      const results = await this.serpSearch(query);

      const snippets = (results.organic_results || []).map(result => result.snippet).slice(0, 3);

      // Try to extract structured data from snippets
      const person: PersonResearch = {
        name,
        snippets
      };

      // Look for LinkedIn profile
      const linkedinResult = results.organic_results?.find(result =>
        result.link.includes('linkedin.com/in/')
      );
      if (linkedinResult) {
        person.linkedinUrl = linkedinResult.link;

        // Try to extract title from LinkedIn snippet
        const titleMatch = linkedinResult.snippet.match(/\b(CEO|CTO|VP|Director|Manager|Senior|Lead|Head of|Chief)\b[^.]*\b(at|@)\s*([^.]*)/i);
        if (titleMatch) {
          person.likelyTitle = titleMatch[0].trim();
        }
      }

      // Try to extract company from other results if not provided
      if (!company) {
        for (const result of results.organic_results || []) {
          const companyMatch = result.snippet.match(/\bat\s+([A-Z][a-zA-Z\s&]+(?:Inc|LLC|Corp|Ltd)?)/);
          if (companyMatch) {
            person.likelyCompany = companyMatch[1].trim();
            break;
          }
        }
      }

      return person;

    } catch (error) {
      console.warn(`Person research failed for ${name}:`, error);
      return { name, snippets: [] };
    }
  }

  async researchCompany(domain: string): Promise<CompanyResearch> {
    if (!domain) {
      return { domain: '', snippets: [] };
    }

    try {
      console.log(`Researching company: ${domain}`);

      // Search for company info
      const companyQuery = `site:${domain} OR "${domain}" company`;
      const results = await this.serpSearch(companyQuery);

      const snippets = (results.organic_results || []).map(result => result.snippet).slice(0, 3);

      const company: CompanyResearch = {
        domain,
        snippets
      };

      // Extract company description from about pages
      const aboutResult = results.organic_results?.find(result =>
        result.link.includes('/about') || result.title.toLowerCase().includes('about')
      );

      if (aboutResult) {
        company.description = aboutResult.snippet;
      }

      // Look for industry indicators
      const industryKeywords = [
        'software', 'technology', 'fintech', 'healthcare', 'consulting',
        'marketing', 'advertising', 'manufacturing', 'retail', 'e-commerce',
        'SaaS', 'cloud', 'cybersecurity', 'AI', 'machine learning'
      ];

      for (const snippet of snippets) {
        const foundKeyword = industryKeywords.find(keyword =>
          snippet.toLowerCase().includes(keyword.toLowerCase())
        );
        if (foundKeyword) {
          company.industry = foundKeyword;
          break;
        }
      }

      // Search for recent news
      try {
        const newsQuery = `"${domain}" OR "${company.description?.split(' ')[0] || domain}" news`;
        const newsResults = await this.serpSearch(newsQuery, { tbm: 'nws' });

        if (newsResults.news_results) {
          company.recentNews = newsResults.news_results
            .slice(0, 2)
            .map(news => `${news.title} (${news.date})`);
        }
      } catch (error) {
        console.warn('Failed to fetch news for company:', error);
      }

      return company;

    } catch (error) {
      console.warn(`Company research failed for ${domain}:`, error);
      return { domain, snippets: [] };
    }
  }

  summarizeResearch(person: PersonResearch, company: CompanyResearch): string {
    const parts: string[] = [];

    // Person research summary
    if (person.likelyTitle && person.likelyCompany) {
      parts.push(`Research suggests: ${person.name} is ${person.likelyTitle} at ${person.likelyCompany}`);
    } else if (person.likelyTitle) {
      parts.push(`Research suggests: ${person.name} holds position of ${person.likelyTitle}`);
    } else if (person.likelyCompany) {
      parts.push(`Research suggests: ${person.name} works at ${person.likelyCompany}`);
    }

    if (person.linkedinUrl) {
      parts.push('LinkedIn profile found');
    }

    // Company research summary
    if (company.industry) {
      parts.push(`Company appears to be in ${company.industry} industry`);
    }

    if (company.recentNews && company.recentNews.length > 0) {
      parts.push(`Recent news: ${company.recentNews[0]}`);
    }

    // Keep it brief - only include if it adds signal
    if (parts.length === 0) {
      return '';
    }

    const summary = parts.join('. ') + '.';

    // Limit to ~2-3 sentences maximum
    if (summary.length > 300) {
      return summary.substring(0, 300) + '...';
    }

    return summary;
  }

  shouldResearch(contact: EnrichedContact): boolean {
    // Skip research if SerpAPI not configured
    if (!this.serpApiKey) {
      return false;
    }

    // Skip if we already have full Attio data
    if (contact.enrichmentLevel === 'full') {
      return false;
    }

    // Research if we have minimal or no data
    const hasMinimalData = !contact.name || !contact.companyName || !contact.title;
    return hasMinimalData;
  }
}
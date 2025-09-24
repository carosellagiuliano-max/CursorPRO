import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';
import { createRateLimit } from '@/lib/utils/rate-limit';

const errorReportSchema = z.object({
  message: z.string().max(1000),
  stack: z.string().optional(),
  digest: z.string().optional(),
  componentStack: z.string().optional(),
  level: z.enum(['component', 'page', 'critical']).default('component'),
  timestamp: z.string(),
  url: z.string().url(),
  userAgent: z.string().max(500),
  userId: z.string().optional(),
  props: z.string().optional(),
  type: z.string().default('error-boundary'),
  errorId: z.string().optional(),
  resolved: z.boolean().default(false),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  context: z.record(z.any()).optional()
});

type ErrorReport = z.infer<typeof errorReportSchema>;

// Rate limiting for error reports (prevent spam)
const limiter = createRateLimit.strict(); // 10 requests per minute

export async function POST(request: NextRequest) {
  try {
    // Apply rate limiting
    const identifier = request.ip ?? 'anonymous';
    const rateLimitResult = await limiter.check(10, identifier);

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded for error reporting' },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.reset).toISOString()
          }
        }
      );
    }

    const body = await request.json();
    const errorData = errorReportSchema.parse(body);

    // Determine severity based on level and message content
    const severity = determineSeverity(errorData);
    const processedError = {
      ...errorData,
      severity,
      ip: request.ip,
      id: crypto.randomUUID(),
      reported_at: new Date().toISOString()
    };

    // Store error in database
    await storeError(processedError);

    // Send to external monitoring services in production
    if (process.env.NODE_ENV === 'production') {
      await sendToMonitoringServices(processedError);
    }

    // Log error for development
    if (process.env.NODE_ENV === 'development') {
      console.group('🚨 Error Report Received');
      console.log('Error ID:', processedError.id);
      console.log('Level:', processedError.level);
      console.log('Severity:', severity);
      console.log('Message:', processedError.message);
      console.log('URL:', processedError.url);
      console.log('User ID:', processedError.userId || 'anonymous');
      console.groupEnd();
    }

    return NextResponse.json({
      success: true,
      errorId: processedError.id,
      severity,
      message: 'Error report received and processed'
    });

  } catch (error) {
    console.error('Failed to process error report:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid error report format', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to process error report' },
      { status: 500 }
    );
  }
}

// GET endpoint to retrieve error statistics (for admin dashboard)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const timeframe = searchParams.get('timeframe') || '24h';
    const level = searchParams.get('level');
    const resolved = searchParams.get('resolved');

    const supabase = createServerClient();

    // Build query
    let query = supabase
      .from('error_reports')
      .select('*', { count: 'exact' });

    // Apply timeframe filter
    const now = new Date();
    let timeLimit: Date;
    switch (timeframe) {
      case '1h':
        timeLimit = new Date(now.getTime() - 60 * 60 * 1000);
        break;
      case '24h':
        timeLimit = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        timeLimit = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        timeLimit = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        timeLimit = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }

    query = query.gte('reported_at', timeLimit.toISOString());

    // Apply level filter
    if (level) {
      query = query.eq('level', level);
    }

    // Apply resolved filter
    if (resolved !== null) {
      query = query.eq('resolved', resolved === 'true');
    }

    // Order by most recent
    query = query.order('reported_at', { ascending: false }).limit(100);

    const { data: errors, error, count } = await query;

    if (error) {
      throw error;
    }

    // Calculate statistics
    const stats = calculateErrorStats(errors || []);

    return NextResponse.json({
      success: true,
      errors: errors || [],
      count: count || 0,
      stats,
      timeframe,
      timestamp: now.toISOString()
    });

  } catch (error) {
    console.error('Failed to retrieve error reports:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve error reports' },
      { status: 500 }
    );
  }
}

async function storeError(errorData: any) {
  try {
    const supabase = createServerClient();

    const { error } = await supabase
      .from('error_reports')
      .insert({
        id: errorData.id,
        message: errorData.message,
        stack: errorData.stack,
        digest: errorData.digest,
        component_stack: errorData.componentStack,
        level: errorData.level,
        severity: errorData.severity,
        url: errorData.url,
        user_agent: errorData.userAgent,
        user_id: errorData.userId,
        error_type: errorData.type,
        error_id: errorData.errorId,
        ip_address: errorData.ip,
        context: errorData.context,
        resolved: false,
        reported_at: errorData.reported_at
      });

    if (error) {
      console.error('Failed to store error in database:', error);
    }
  } catch (error) {
    console.error('Database error when storing error report:', error);
  }
}

async function sendToMonitoringServices(errorData: any) {
  // Send to Sentry
  if (process.env.SENTRY_DSN) {
    try {
      // In a real implementation, you would use the Sentry SDK
      // This is a placeholder for the API call
      await fetch('https://sentry.io/api/error-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(errorData)
      });
    } catch (error) {
      console.warn('Failed to send error to Sentry:', error);
    }
  }

  // Send to LogRocket or other services
  if (process.env.LOGROCKET_APP_ID) {
    try {
      // Placeholder for LogRocket integration
      console.log('Would send to LogRocket:', errorData.id);
    } catch (error) {
      console.warn('Failed to send error to LogRocket:', error);
    }
  }

  // Send critical errors to Slack/Discord
  if (errorData.severity === 'critical' && process.env.SLACK_WEBHOOK_URL) {
    try {
      await fetch(process.env.SLACK_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `🚨 Critical Error Detected`,
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: `*Critical Error Detected*\n\n*Error ID:* ${errorData.id}\n*Message:* ${errorData.message}\n*URL:* ${errorData.url}\n*User:* ${errorData.userId || 'Anonymous'}`
              }
            }
          ]
        })
      });
    } catch (error) {
      console.warn('Failed to send critical error to Slack:', error);
    }
  }
}

function determineSeverity(errorData: ErrorReport): 'low' | 'medium' | 'high' | 'critical' {
  if (errorData.level === 'critical') return 'critical';
  if (errorData.level === 'page') return 'high';

  // Check for critical keywords in error message
  const criticalKeywords = [
    'payment', 'stripe', 'sumup', 'booking', 'authentication',
    'unauthorized', 'permission', 'security', 'database'
  ];

  const highKeywords = [
    'network', 'api', 'server', 'timeout', 'connection'
  ];

  const message = errorData.message.toLowerCase();

  if (criticalKeywords.some(keyword => message.includes(keyword))) {
    return 'critical';
  }

  if (highKeywords.some(keyword => message.includes(keyword))) {
    return 'high';
  }

  // Check stack trace depth (deeper = more complex = higher severity)
  if (errorData.stack && errorData.stack.split('\n').length > 20) {
    return 'medium';
  }

  return 'low';
}

function calculateErrorStats(errors: any[]) {
  const total = errors.length;
  const byLevel = errors.reduce((acc, error) => {
    acc[error.level] = (acc[error.level] || 0) + 1;
    return acc;
  }, {});

  const bySeverity = errors.reduce((acc, error) => {
    acc[error.severity] = (acc[error.severity] || 0) + 1;
    return acc;
  }, {});

  const resolved = errors.filter(e => e.resolved).length;
  const unresolved = total - resolved;

  const topErrors = errors
    .reduce((acc, error) => {
      const key = error.message;
      if (!acc[key]) {
        acc[key] = { count: 0, latest: error.reported_at, level: error.level };
      }
      acc[key].count++;
      if (error.reported_at > acc[key].latest) {
        acc[key].latest = error.reported_at;
      }
      return acc;
    }, {});

  const topErrorsList = Object.entries(topErrors)
    .map(([message, data]: [string, any]) => ({
      message,
      count: data.count,
      latest: data.latest,
      level: data.level
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    total,
    resolved,
    unresolved,
    byLevel,
    bySeverity,
    topErrors: topErrorsList
  };
}
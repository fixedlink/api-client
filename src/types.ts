/**
 * The wire shapes, as `/api/v1` sends them.
 *
 * These are hand-written rather than imported from `@/modules/api`, and that is
 * not laziness. Those schemas reach into the domain modules for their enums,
 * which reach into Prisma, so importing one here would pull the server into a
 * browser bundle.
 *
 * The copy is checked instead of trusted. `tests/unit/api-client-contract.test.ts`
 * compares every field here against the generated OpenAPI document, so a
 * rename on the server fails the build rather than reaching a client.
 */

export interface Link {
  id: string;
  slug: string;
  destination: string;
  shortUrl: string;
  status: string;
  state: string;
  clicks: number;
  tags: string[];
  category: string | null;
  domain: { id: string; hostname: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Domain {
  id: string;
  hostname: string;
  status: string;
  linkCount: number;
  createdAt: string;
}

export interface Pagination {
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface LinkList {
  data: Link[];
  meta: Pagination;
}

export interface CreateLinkRequest {
  destination: string;
  slug?: string;
  domainId?: string | null;
  tags?: string[];
  category?: string | null;
  monitor?: boolean;
}

export interface ListLinksQuery {
  page?: number;
  perPage?: number;
  search?: string;
  status?: string;
  tag?: string;
  category?: string;
  domainId?: string;
  sortBy?: 'createdAt' | 'clicks' | 'slug';
  sortOrder?: 'asc' | 'desc';
}

/** The error envelope every endpoint uses. */
export interface ApiErrorBody {
  error: { code: string; message: string };
}

export interface UpdateLinkRequest {
  destination?: string;
  slug?: string;
  tags?: string[];
  /** Null clears it. Absent leaves it alone. */
  category?: string | null;
  /** Only `active` and `paused` can be set. Deletion is its own call. */
  status?: 'active' | 'paused';
}

export type AnalyticsRange = '7d' | '30d' | '90d' | '365d';

export interface AnalyticsCount {
  key: string;
  count: number;
}

export interface LinkAnalytics {
  range: AnalyticsRange;
  clicks: number;
  uniqueVisitors: number;
  timeSeries: { date: string; count: number }[];
  breakdowns: {
    countries: AnalyticsCount[];
    referrers: AnalyticsCount[];
    devices: AnalyticsCount[];
    browsers: AnalyticsCount[];
    operatingSystems: AnalyticsCount[];
  };
}

export interface QrOptions {
  format?: 'svg' | 'png';
  /** PNG only. Between 64 and 2048. */
  size?: number;
  margin?: number;
  /** Six-digit hex, including the hash. */
  dark?: string;
  light?: string;
}

/** A QR code as the API sent it, ready to be written to a response. */
export interface QrImage {
  contentType: string;
  body: ArrayBuffer;
}

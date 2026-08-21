# @fixedlink/api-client

A typed client for the [FixedLink](https://fixed.link) REST API. No
dependencies, works anywhere `fetch` does.

```bash
npm install @fixedlink/api-client
```

```ts
import { createApiClient, ApiError } from '@fixedlink/api-client';

const fixedlink = createApiClient({
  baseUrl: 'https://fixed.link',
  getToken: () => process.env.FIXEDLINK_API_KEY!,
});

const link = await fixedlink.createLink({
  destination: 'https://acme.com/promotions/spring',
  slug: 'spring-sale',
});

console.log(link.shortUrl);
```

`getToken` is called on every request, so a caller holding a refreshable OAuth
token can renew it between calls. A caller holding an API key returns a
constant.

## Errors

Every non-2xx throws an `ApiError` carrying the code the server chose. Branch
on `code`, and show `message` to a person.

```ts
try {
  await fixedlink.createLink({ destination, slug });
} catch (error) {
  if (error instanceof ApiError && error.isUpgradeRequired) {
    // the account's plan does not include this
  }
}
```

`isAuthFailure`, `isUpgradeRequired` and `isNotFound` cover the three you will
actually handle.

## What it covers

Links, their analytics and their QR codes, plus the account's custom domains.
The full API is larger. Fetch the spec from
`https://fixed.link/api/v1/openapi.json` for everything else.

## Keys

An API key comes from Dashboard, Settings, API. It is shown once. API access is
a paid feature.

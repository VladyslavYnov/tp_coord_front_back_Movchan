import { ApolloClient, InMemoryCache, createHttpLink, split } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';
import { getMainDefinition } from '@apollo/client/utilities';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient } from 'graphql-ws';

// Use the correct Hasura URL - if running in Docker, use the container name
// Otherwise use localhost
const HASURA_GRAPHQL_URL = 
  process.env.NEXT_PUBLIC_HASURA_URL || 
  (typeof window !== 'undefined' 
    ? 'http://localhost:8081/v1/graphql' 
    : 'http://hasura_tp_coord_front_back:8080/v1/graphql');

// WebSocket URL (ws:// for HTTP, wss:// for HTTPS)
const HASURA_WS_URL = HASURA_GRAPHQL_URL
  .replace('http://', 'ws://')
  .replace('https://', 'wss://');

const httpLink = createHttpLink({
  uri: HASURA_GRAPHQL_URL,
  credentials: 'same-origin',
});

// WebSocket link for subscriptions
const wsLink = typeof window !== 'undefined' ? new GraphQLWsLink(
  createClient({
    url: HASURA_WS_URL,
    connectionParams: () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      return token ? { Authorization: `Bearer ${token}` } : {};
    },
    shouldRetry: () => true,
  })
) : null;

// Error link for debugging
const errorLink = onError(({ graphQLErrors, networkError, operation }) => {
  if (graphQLErrors) {
    graphQLErrors.forEach(({ message, locations, path }) => {
      console.error(
        `[GraphQL error]: Message: ${message}, Location: ${locations}, Path: ${path}`
      );
    });
  }
  if (networkError) {
    console.error(`[Network error]: ${networkError}`);
    console.error('Hasura URL:', HASURA_GRAPHQL_URL);
    console.error('Operation:', operation.operationName);
  }
});

const authLink = setContext((_, { headers }) => {
  // Get token from localStorage
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  
  return {
    headers: {
      ...headers,
      'Content-Type': 'application/json',
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : {}),
    },
  };
});

// Split link: use WebSocket for subscriptions, HTTP for queries and mutations
const splitLink = typeof window !== 'undefined' && wsLink
  ? split(
      ({ query }) => {
        const definition = getMainDefinition(query);
        return (
          definition.kind === 'OperationDefinition' &&
          definition.operation === 'subscription'
        );
      },
      wsLink,
      authLink.concat(httpLink)
    )
  : authLink.concat(httpLink);

export const client = new ApolloClient({
  link: errorLink.concat(splitLink),
  cache: new InMemoryCache(),
  defaultOptions: {
    watchQuery: {
      errorPolicy: 'all',
    },
    query: {
      errorPolicy: 'all',
    },
  },
});

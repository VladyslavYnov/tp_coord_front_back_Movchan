'use client';

import { useSubscription, gql } from '@apollo/client';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useEffect } from 'react';

// GraphQL subscription to get products by company (real-time updates)
const SUBSCRIBE_PRODUCTS_BY_COMPANY = gql`
  subscription SubscribeProductsByCompany($company_id: Int!) {
    product(where: { company_id: { _eq: $company_id } }) {
      id
      name
      comment
      quantity
      company_id
      company {
        id
        name
      }
    }
  }
`;

// GraphQL subscription to get company info (real-time updates)
const SUBSCRIBE_COMPANY = gql`
  subscription SubscribeCompany($company_id: Int!) {
    company(where: { id: { _eq: $company_id } }) {
      id
      name
    }
  }
`;

interface Product {
  id: number;
  name: string;
  comment: string;
  quantity: number;
  company_id: number;
  company?: {
    id: number;
    name: string;
  };
}

interface Company {
  id: number;
  name: string;
}

export default function ProductManagerGraphQL() {
  const { user } = useAuth();
  const companyId = user?.company_id;
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');

  // Subscription to get company info (real-time)
  const { data: companyData, loading: companyLoading, error: companyError } = useSubscription(
    SUBSCRIBE_COMPANY,
    {
      variables: { company_id: companyId || 0 },
      skip: !companyId,
      onSubscriptionData: () => setConnectionStatus('connected'),
      onError: () => setConnectionStatus('disconnected'),
    }
  );

  // Subscription to get products for the user's company (real-time)
  const { data: productsData, loading: productsLoading, error: productsError } = useSubscription(
    SUBSCRIBE_PRODUCTS_BY_COMPANY,
    {
      variables: { company_id: companyId || 0 },
      skip: !companyId,
      onSubscriptionData: () => setConnectionStatus('connected'),
      onError: () => setConnectionStatus('disconnected'),
    }
  );

  const products: Product[] = productsData?.product || [];
  const company: Company | null = companyData?.company?.[0] || null;

  useEffect(() => {
    if (productsData || companyData) {
      setConnectionStatus('connected');
    }
  }, [productsData, companyData]);

  if (companyLoading || productsLoading) {
    return (
      <div className="p-4">
        <div className="text-center text-black">Chargement des données...</div>
      </div>
    );
  }

  if (companyError || productsError) {
    const error = companyError || productsError;
    const isNetworkError = error?.networkError || error?.message?.includes('Failed to fetch');
    
    return (
      <div className="p-4">
        <div className="bg-red-100 border border-red-400 text-red-900 px-4 py-3 rounded">
          <p className="font-bold text-black">Erreur</p>
          <p className="text-black">
            {isNetworkError 
              ? 'Impossible de se connecter à Hasura. Vérifiez que Hasura est démarré et accessible sur http://localhost:8081'
              : error?.message || 'Une erreur est survenue'}
          </p>
          {error && (
            <details className="mt-2 text-sm">
              <summary className="text-black cursor-pointer">Détails de l'erreur</summary>
              <pre className="mt-2 whitespace-pre-wrap text-black bg-white p-2 rounded border">
                {JSON.stringify({
                  message: error.message,
                  networkError: error.networkError,
                  graphQLErrors: error.graphQLErrors,
                  hasuraUrl: typeof window !== 'undefined' 
                    ? (process.env.NEXT_PUBLIC_HASURA_URL || 'http://localhost:8081/v1/graphql')
                    : 'N/A'
                }, null, 2)}
              </pre>
            </details>
          )}
        </div>
      </div>
    );
  }

  if (!companyId) {
    return (
      <div className="p-4">
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
          <p>Aucune entreprise associée à votre compte.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl font-bold text-black">Product Manager (GraphQL)</h1>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${
              connectionStatus === 'connected' ? 'bg-green-500' : 
              connectionStatus === 'connecting' ? 'bg-yellow-500' : 
              'bg-red-500'
            }`}></div>
            <span className="text-xs text-black">
              {connectionStatus === 'connected' ? 'Temps réel actif' : 
               connectionStatus === 'connecting' ? 'Connexion...' : 
               'Déconnecté'}
            </span>
          </div>
        </div>
        {company && (
          <div className="text-black">
            <p>
              <strong>Entreprise:</strong> {company.name} (ID: {company.id})
            </p>
          </div>
        )}
      </div>

      {products.length === 0 ? (
        <div className="bg-gray-100 border border-gray-300 px-4 py-3 rounded">
          <p className="text-black">Aucun produit trouvé pour votre entreprise.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <h2 className="text-lg font-semibold mb-3 text-black">
            Produits ({products.length})
          </h2>
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                    Nom
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                    Commentaire
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                    Quantité
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">
                    Entreprise
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-black">{product.name}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-black">{product.comment || '-'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-black">{product.quantity}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-black">
                        {product.company?.name || `ID: ${product.company_id}`}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Alternative list view */}
      <div className="mt-6">
        <h2 className="text-lg font-semibold mb-3 text-black">Vue liste</h2>
        <ul className="space-y-2">
          {products.map((product) => (
            <li
              key={product.id}
              className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm"
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-lg text-black">{product.name}</h3>
                  <p className="text-black text-sm mt-1">{product.comment || 'Aucun commentaire'}</p>
                  <div className="mt-2 flex gap-4 text-sm text-black">
                    <span>Quantité: <strong>{product.quantity}</strong></span>
                    <span>
                      Entreprise: <strong>{product.company?.name || `ID: ${product.company_id}`}</strong>
                    </span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

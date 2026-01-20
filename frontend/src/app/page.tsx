'use client';

import { useState } from 'react';
import { useAuth } from "@/contexts/AuthContext";
import ProductManager from "./components/ProductManager";
import ProductManagerGraphQL from "./components/ProductManagerGraphQL";
import LoginForm from "./components/LoginForm";

export default function Home() {
  const { isAuthenticated, isLoading, user, logout } = useAuth();
  const [viewMode, setViewMode] = useState<'rest' | 'graphql'>('rest');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Chargement...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50">
        <LoginForm />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-3 flex justify-between items-center">
          <h1 className="text-xl font-bold">Product Manager</h1>
          <div className="flex items-center gap-4">
            <div className="flex gap-2">
              <button
                onClick={() => setViewMode('rest')}
                className={`px-3 py-1 rounded text-sm ${
                  viewMode === 'rest'
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                REST API
              </button>
              <button
                onClick={() => setViewMode('graphql')}
                className={`px-3 py-1 rounded text-sm ${
                  viewMode === 'graphql'
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                GraphQL
              </button>
            </div>
            <span className="text-sm text-gray-600">
              Connecté en tant que: <strong>{user?.username}</strong>
            </span>
            <button
              onClick={logout}
              className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
            >
              Déconnexion
            </button>
          </div>
        </div>
      </nav>
      <div className="container mx-auto p-4">
        {viewMode === 'rest' ? <ProductManager /> : <ProductManagerGraphQL />}
      </div>
    </div>
  );
}

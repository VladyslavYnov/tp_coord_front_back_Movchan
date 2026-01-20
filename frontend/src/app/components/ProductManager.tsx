'use client';

import { useState, useEffect } from 'react';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL!;
const productUri = `${BACKEND_URL}/api/product`;

// Helper function to get auth headers
const getAuthHeaders = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
};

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

export default function ProductManager() {
  const [products, setProducts] = useState<Product[]>([]);
  const [newProduct, setNewProduct] = useState<Partial<Product>>({
    name: '',
    comment: '',
    quantity: 0,
    company_id: 1,
  });
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Fetch products
  useEffect(() => {
    fetch(productUri, {
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error('Failed to fetch products');
        }
        return res.json();
      })
      .then((data) => setProducts(data.data ?? []))
      .catch(console.error);
  }, []);

  // Add product
  const addProduct = async () => {
    if (
      !newProduct.name ||
      !newProduct.comment ||
      newProduct.quantity === undefined ||
      !newProduct.company_id
    ) {
      alert('Please fill in all fields.');
      return;
    }

    const res = await fetch(productUri, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(newProduct),
    });

    const product = await res.json();
    setProducts((prev) => [...prev, product]);

    setNewProduct({
      name: '',
      comment: '',
      quantity: 0,
      company_id: 1,
    });
  };

  // Update product
  const updateProduct = async () => {
    if (!editingProduct) return;

    await fetch(`${productUri}/${editingProduct.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(editingProduct),
    });

    setProducts((prev) =>
      prev.map((p) => (p.id === editingProduct.id ? editingProduct : p))
    );
    setEditingProduct(null);
  };

  // Delete product
  const deleteProduct = async (id: number) => {
    await fetch(`${productUri}/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="p-4">
      <h1 className="text-xl font-bold mb-4">Product Manager</h1>

      {/* Create */}
      <div className="mb-4">
        <input
          className="border p-2 mr-2"
          placeholder="Name"
          value={newProduct.name}
          onChange={(e) =>
            setNewProduct({ ...newProduct, name: e.target.value })
          }
        />
        <input
          className="border p-2 mr-2"
          placeholder="Comment"
          value={newProduct.comment}
          onChange={(e) =>
            setNewProduct({ ...newProduct, comment: e.target.value })
          }
        />
        <input
          type="number"
          className="border p-2 mr-2"
          placeholder="Quantity"
          value={newProduct.quantity}
          onChange={(e) =>
            setNewProduct({
              ...newProduct,
              quantity: parseInt(e.target.value, 10),
            })
          }
        />
        <input
          type="number"
          className="border p-2 mr-2"
          placeholder="Company ID"
          value={newProduct.company_id}
          onChange={(e) =>
            setNewProduct({
              ...newProduct,
              company_id: parseInt(e.target.value, 10),
            })
          }
        />
        <button
          onClick={addProduct}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Add
        </button>
      </div>

      {/* List */}
      <ul>
        {products.map((product) => (
          <li key={product.id} className="mb-2 flex justify-between">
            <span>
              <b>{product.name}</b> – {product.comment} ({product.quantity}) |
              Company {product.company?.name ?? product.company_id}
            </span>
            <div>
              <button
                onClick={() => setEditingProduct(product)}
                className="bg-yellow-500 text-white px-2 py-1 rounded mr-2"
              >
                Edit
              </button>
              <button
                onClick={() => deleteProduct(product.id)}
                className="bg-red-500 text-white px-2 py-1 rounded"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Edit */}
      {editingProduct && (
        <div className="mt-4">
          <input
            className="border p-2 mr-2"
            value={editingProduct.name}
            onChange={(e) =>
              setEditingProduct({ ...editingProduct, name: e.target.value })
            }
          />
          <input
            className="border p-2 mr-2"
            value={editingProduct.comment}
            onChange={(e) =>
              setEditingProduct({ ...editingProduct, comment: e.target.value })
            }
          />
          <input
            type="number"
            className="border p-2 mr-2"
            value={editingProduct.quantity}
            onChange={(e) =>
              setEditingProduct({
                ...editingProduct,
                quantity: parseInt(e.target.value, 10),
              })
            }
          />
          <input
            type="number"
            className="border p-2 mr-2"
            value={editingProduct.company_id}
            onChange={(e) =>
              setEditingProduct({
                ...editingProduct,
                company_id: parseInt(e.target.value, 10),
              })
            }
          />
          <button
            onClick={updateProduct}
            className="bg-green-500 text-white px-4 py-2 rounded"
          >
            Update
          </button>
        </div>
      )}
    </div>
  );
}
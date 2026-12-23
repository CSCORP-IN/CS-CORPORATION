import API_BASE_URL from '../config';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getAuthHeaders } from '../utils/authToken';
import { useAuth } from './AuthContext';

const ArticleContext = createContext();
const API_URL = `${API_BASE_URL}/api/articles`;

export const useArticles = () => useContext(ArticleContext);

export const ArticleProvider = ({ children }) => {
    const { isAuthenticated, user } = useAuth();
    const [articles, setArticles] = useState(() => {
        try {
            const raw = localStorage.getItem('cache_articles');
            return raw ? JSON.parse(raw) : [];
        } catch { return []; }
    });
    const [loading, setLoading] = useState(() => {
        try {
            const raw = localStorage.getItem('cache_articles');
            return !(raw && JSON.parse(raw).length > 0);
        } catch { return true; }
    });

    const fetchArticles = useCallback(async () => {
        try {
            const response = await fetch(API_URL, {
                headers: getAuthHeaders()
            });
            const data = await response.json();
            if (Array.isArray(data)) {
                setArticles(data);
                try {
                    localStorage.setItem('cache_articles', JSON.stringify(data));
                } catch { }
            }
            setLoading(false);
        } catch (error) {
            console.error('Error fetching articles:', error);
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchArticles();
    }, [fetchArticles, isAuthenticated, user?.role]);

    const addArticle = async (newArticle) => {
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(newArticle)
            });
            if (response.ok) fetchArticles();
        } catch (error) {
            console.error('Error adding article:', error);
        }
    };

    const approveArticle = async (id) => {
        try {
            const response = await fetch(`${API_URL}/${id}/approve`, {
                method: 'PATCH',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' })
            });
            if (response.ok) {
                await fetchArticles();
                return { success: true };
            }
        } catch (error) {
            console.error('Error approving article:', error);
            return { success: false, message: error.message };
        }
    };

    const rejectArticle = async (id) => {
        try {
            const response = await fetch(`${API_URL}/${id}/status`, {
                method: 'PATCH',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify({ status: 'rejected' })
            });
            if (response.ok) {
                await fetchArticles();
                return { success: true };
            }
        } catch (error) {
            console.error('Error rejecting article:', error);
            return { success: false, message: error.message };
        }
    };

    const updateArticle = async (id, updatedData) => {
        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: 'PUT',
                headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(updatedData)
            });
            if (response.ok) fetchArticles();
        } catch (error) {
            console.error('Error updating article:', error);
        }
    };

    const deleteArticle = async (id) => {
        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: 'DELETE',
                headers: getAuthHeaders()
            });
            if (response.ok) fetchArticles();
        } catch (error) {
            console.error('Error deleting article:', error);
        }
    };

    return (
        <ArticleContext.Provider value={{ articles, loading, addArticle, approveArticle, rejectArticle, updateArticle, deleteArticle, refetchArticles: fetchArticles }}>
            {children}
        </ArticleContext.Provider>
    );
};

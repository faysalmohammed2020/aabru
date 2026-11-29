// components/blog/BlogList.tsx
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";

interface Blog {
  id: number;
  slug?: string;
  title: string;
  summary: string;
  author: string;
  date: string | Date;
  image?: string;
  createdAt: string | Date;
  updatedAt: string | Date;
}

// Helper function to format the time since creation in Bengali (e.g., "১৫ মিনিট আগে")
const formatFacebookTime = (date: string | Date, now: Date): string => {
  const past = new Date(date);

  const diffMs = now.getTime() - past.getTime();
  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  // ---- Facebook Short Rules ----
  if (seconds < 60) return "Just now";
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;

  // ---- Yesterday ----
  if (days === 1) {
    return `Yesterday at ${past.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    })}`;
  }

  // ---- Same Year → March 12 at 3:45 PM ----
  if (past.getFullYear() === now.getFullYear()) {
    return past.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
    }) + 
    " at " +
    past.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  // ---- Previous Years → March 12, 2022 at 3:45 PM ----
  return past.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }) + 
  " at " +
  past.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
};

export default function AllBlogs({ initialBlogs, initialTotalPages = 1 }: { initialBlogs?: Blog[]; initialTotalPages?: number }) {
  const [blogs, setBlogs] = useState<Blog[]>(initialBlogs ?? []);
  const [loading, setLoading] = useState(!initialBlogs);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [cache, setCache] = useState<Map<string, Blog[]>>(new Map());
  const [paginationCache, setPaginationCache] = useState<Map<number, { blogs: Blog[], totalPages: number }>>(new Map());

  // Memoize the fetch function to prevent unnecessary re-creations
  const fetchBlogs = useCallback(async (pageNum: number) => {
    const cacheKey = `page-${pageNum}`;
    
    // Check cache first
    if (cache.has(cacheKey)) {
      const cachedData = paginationCache.get(pageNum);
      if (cachedData) {
        setBlogs(cachedData.blogs);
        setTotalPages(cachedData.totalPages);
        setLoading(false);
        return;
      }
    }

    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: "10", // Showing 10 blogs per page
      });

      // API call to fetch all blogs
      const response = await fetch(`/api/blog?${params}`);
      const isJson = response.headers
        .get("content-type")
        ?.includes("application/json");
      const data = isJson ? await response.json() : null;

      if (response.ok && data?.blogs) {
        // Update cache
        setCache(prev => new Map(prev).set(cacheKey, data.blogs));
        setPaginationCache(prev => new Map(prev).set(pageNum, { blogs: data.blogs, totalPages: data.pagination?.pages || 1 }));
        
        setBlogs(data.blogs);
        setTotalPages(data.pagination?.pages || 1);
      }
    } catch (error) {
      console.error("Error fetching blogs:", error);
      // Optionally show a user-friendly error message
    } finally {
      setLoading(false);
    }
  }, [cache, paginationCache]);

  // Keep the server and first browser render identical; localize after hydration.
  const [displayNow, setDisplayNow] = useState<Date | null>(null);
  useEffect(() => {
    setDisplayNow(new Date());
  }, []);

  // Memoize blog items to prevent unnecessary re-renders
  const blogItems = useMemo(() => {
    return blogs.map((blog) => ({
      ...blog,
      href: `/ecommerce/blogs/${encodeURIComponent(blog.slug || String(blog.id))}`,
      formattedDate: displayNow
        ? formatFacebookTime(blog.createdAt, displayNow)
        : new Date(blog.createdAt).toISOString().slice(0, 10),
    }));
  }, [blogs, displayNow]);

  // Memoize pagination buttons
  const paginationButtons = useMemo(() => {
    if (totalPages <= 1) return null;
    
    return Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => ({
      pageNum,
      isActive: page === pageNum,
    }));
  }, [totalPages, page]);

  useEffect(() => {
    if (page === 1 && initialBlogs) {
      setBlogs(initialBlogs);
      setTotalPages(initialTotalPages);
      setLoading(false);
      return;
    }
    fetchBlogs(page);
  }, [page, fetchBlogs, initialBlogs, initialTotalPages]);

  if (loading) {
    return (
      <div className="aabru-blog-grid" aria-busy="true" aria-label="Loading posts">
        {[0, 1, 2].map(i => (
          <div key={i} className="aabru-blog-card"><a aria-hidden="true">
            <div className="aabru-blog-media animate-pulse" />
            <div className="aabru-blog-body"><div className="h-3 w-24 rounded bg-muted animate-pulse" /><div className="h-6 w-4/5 rounded bg-muted animate-pulse" /><div className="h-4 w-full rounded bg-muted animate-pulse" /></div>
          </a></div>
        ))}
      </div>
    );
  }

  if (blogs.length === 0) {
    return (
      <div className="aabru-blog-empty">
        <span aria-hidden="true">✦</span>
        <h2>Our journal is on its way</h2>
        <p>Styling notes, Eid edits and fabric-care guides are coming soon. In the meantime, explore our latest pieces.</p>
        <div>
          <Link href="/ecommerce/products?sort=newest" className="aabru-btn aabru-btn-primary">Shop new arrivals</Link>
          <Link href="/ecommerce/history" className="aabru-btn aabru-btn-ghost">Read our story</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="aabru-blog">
      <section aria-label="Blog posts" className="aabru-blog-grid">
        {blogItems.map((blog, index) => (
          <article key={blog.id} className={`aabru-blog-card${index === 0 && page === 1 ? " aabru-blog-card-lead" : ""}`}>
            <Link href={blog.href} aria-label={`Read: ${blog.title}`}>
              <div className="aabru-blog-media">
                {blog.image ? <img src={blog.image} alt="" loading={index < 3 ? "eager" : "lazy"} /> : <span aria-hidden="true">aabru</span>}
                <span className="aabru-blog-tag">Journal</span>
              </div>
              <div className="aabru-blog-body">
                <time dateTime={new Date(blog.createdAt).toISOString()}>{blog.formattedDate}</time>
                <h2>{blog.title}</h2>
                {blog.summary ? <p>{blog.summary}</p> : null}
                <span className="aabru-link">Read the story <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M13 6l6 6-6 6" /></svg></span>
              </div>
            </Link>
          </article>
        ))}
      </section>

      {paginationButtons && (
        <nav aria-label="Blog pages" className="aabru-pagination">
          <button type="button" onClick={() => setPage(page - 1)} disabled={page === 1} aria-label="Previous page">‹</button>
          {paginationButtons.map(({ pageNum, isActive }) => (
            <button type="button" key={pageNum} onClick={() => setPage(pageNum)} aria-label={`Page ${pageNum}`} aria-current={isActive ? "page" : undefined}>{pageNum}</button>
          ))}
          <button type="button" onClick={() => setPage(page + 1)} disabled={page === totalPages} aria-label="Next page">›</button>
        </nav>
      )}
    </div>
  );
}

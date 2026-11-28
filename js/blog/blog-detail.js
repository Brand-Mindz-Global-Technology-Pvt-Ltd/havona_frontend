document.addEventListener('DOMContentLoaded', () => {
    // Support both the new /post-slug/ URL and legacy ?slug= links.
    const urlParams = new URLSearchParams(window.location.search);
    const querySlug = urlParams.get('slug');
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const pathSlug = pathParts[pathParts.length - 1];
    const slug = querySlug || (pathSlug !== 'blogdetail.html' ? pathSlug : null);

    if (slug) {
        // Keep old bookmarks working, but show the preferred clean URL.
        if (querySlug && window.history.replaceState) {
            window.history.replaceState({}, '', `/${encodeURIComponent(slug)}/`);
        }
        fetchBlogDetail(slug);
        incrementBlogView(slug);
        initLikeButton(slug);
    } else {
        // Handle missing slug (redirect or show error)
        console.error('No slug provided');
        document.querySelector('main').innerHTML = '<div class="text-center py-20">Blog not found.</div>';
    }
});

function incrementBlogView(slug) {
    const apiUrl = 'https://backend.havonagroup.in/api/blogs/increment_view.php';
    fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: slug })
    })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const viewCountEl = document.getElementById('view-count');
                if (viewCountEl) viewCountEl.textContent = data.views;
            }
        })
        .catch(error => console.error('Error incrementing view:', error));
}

function initLikeButton(slug) {
    const likeBtn = document.getElementById('like-btn');
    const heartIcon = document.getElementById('heart-icon');
    const likeCountEl = document.getElementById('like-count');

    if (!likeBtn) return;

    // Check if user has already liked this blog (local storage for session/persistence)
    let likedBlogs = JSON.parse(localStorage.getItem('liked_blogs') || '[]');
    let isLiked = likedBlogs.includes(slug);

    if (isLiked) {
        heartIcon.classList.remove('ph');
        heartIcon.classList.add('ph-fill', 'text-red-500');
    }

    likeBtn.onclick = () => {
        const action = isLiked ? 'unlike' : 'like';
        const apiUrl = 'https://backend.havonagroup.in/api/blogs/toggle_like.php';

        fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug: slug, action: action })
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    isLiked = !isLiked;
                    if (isLiked) {
                        likedBlogs.push(slug);
                        heartIcon.classList.remove('ph');
                        heartIcon.classList.add('ph-fill', 'text-red-500');
                    } else {
                        likedBlogs = likedBlogs.filter(s => s !== slug);
                        heartIcon.classList.remove('ph-fill', 'text-red-500');
                        heartIcon.classList.add('ph');
                    }
                    localStorage.setItem('liked_blogs', JSON.stringify(likedBlogs));
                    if (likeCountEl) likeCountEl.textContent = data.likes;
                }
            })
            .catch(error => console.error('Error toggling like:', error));
    };
}

function fetchBlogDetail(slug) {
    // API endpoint to fetch specific blog
    const apiUrl = `https://backend.havonagroup.in/api/blogs/fetch.php?slug=${encodeURIComponent(slug)}`;

    fetch(apiUrl)
        .then(response => response.json())
        .then(data => {
            if (data.success && data.data.length > 0) {
                renderBlogDetail(data.data[0]);
                fetchRelatedBlogs(data.data[0].category, data.data[0].id);
            } else {
                document.querySelector('main').innerHTML = '<div class="text-center py-20 font-rethink">Blog not found.</div>';
            }
        })
        .catch(error => {
            console.error('Error fetching blog detail:', error);
            document.querySelector('main').innerHTML = '<div class="text-center py-20 font-rethink">An error occurred while loading the blog.</div>';
        });
}

function renderBlogDetail(blog) {
    const cleanUrl = `${window.location.origin}/${encodeURIComponent(blog.slug)}/`;
    addBreadcrumbSchema(blog.title, cleanUrl);
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
    }
    canonical.href = cleanUrl;

    // Update Hero Title
    const heroTitle = document.getElementById('hero-title');
    if (heroTitle) heroTitle.innerHTML = blog.title;

    // Update Hero Description
    const heroDesc = document.getElementById('hero-desc');
    if (heroDesc) heroDesc.textContent = blog.short_description || '';

    // Update Hero Image
    const heroImage = document.getElementById('hero-image');
    if (heroImage && blog.image) {
        heroImage.src = `https://backend.havonagroup.in/uploads/blogs/${blog.image}`;
    }

    // Update Content Title
    const titleEl = document.querySelector('h2.font-new-york');
    if (titleEl) titleEl.textContent = blog.title;

    // Update Meta/Date
    const dateEl = document.querySelector('p.font-rethink.text-gray-400');
    if (dateEl) {
        const date = new Date(blog.created_at);
        dateEl.textContent = date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        }) + ' ' + date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    // Update Content
    const contentContainer = document.querySelector('.prose');
    if (contentContainer) {
        // If content is HTML, set innerHTML. If it's plain text with newlines, replace them.
        // Usually from a textarea, newlines are common.
        const formattedContent = blog.content.includes('<p>') ? blog.content : blog.content.replace(/\n/g, '<br>');
        contentContainer.innerHTML = formattedContent;
    }

    // Update Views and Likes
    const viewCountEl = document.getElementById('view-count');
    if (viewCountEl) viewCountEl.textContent = blog.views || 0;

    const likeCountEl = document.getElementById('like-count');
    if (likeCountEl) likeCountEl.textContent = blog.likes || 0;

    // Update Page Title
    document.title = `${blog.title} - Havona`;
}

function addBreadcrumbSchema(title, url) {
    const existing = document.getElementById('blog-breadcrumb-schema');
    if (existing) existing.remove();

    const breadcrumb = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
            {
                '@type': 'ListItem',
                position: 1,
                name: 'Home',
                item: 'https://havonagroup.in/'
            },
            {
                '@type': 'ListItem',
                position: 2,
                name: 'Blog',
                item: 'https://havonagroup.in/blog/blog.html'
            },
            {
                '@type': 'ListItem',
                position: 3,
                name: title,
                item: url
            }
        ]
    };

    const script = document.createElement('script');
    script.id = 'blog-breadcrumb-schema';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(breadcrumb);
    document.head.appendChild(script);
}

function fetchRelatedBlogs(category, currentId) {
    // Fetch all blogs and filter by category, excluding current one
    const apiUrl = `https://backend.havonagroup.in/api/blogs/fetch.php?category=${category}&status=Published`;

    fetch(apiUrl)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const related = data.data.filter(b => b.id != currentId).slice(0, 3);
                renderRelatedBlogs(related);
            }
        })
        .catch(error => console.error('Error fetching related blogs:', error));
}

function renderRelatedBlogs(blogs) {
    const container = document.querySelector('.lg\\:col-span-4 .space-y-8');
    if (!container) return;

    if (blogs.length === 0) {
        container.innerHTML = '<p class="text-gray-400 text-sm font-rethink italic">No related stories found in this category.</p>';
        return;
    }

    container.innerHTML = ''; // Clear existing static cards

    blogs.forEach(blog => {
        const imgUrl = blog.image ? `https://backend.havonagroup.in/uploads/blogs/${blog.image}` : 'https://via.placeholder.com/400x400';

        const card = document.createElement('div');
        card.className = 'flex gap-4 group cursor-pointer';
        card.onclick = () => window.location.href = `/${encodeURIComponent(blog.slug)}/`;
        card.innerHTML = `
            <div class="w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl overflow-hidden shadow-md">
                <img src="${imgUrl}"
                    alt="${blog.title}"
                    class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110">
            </div>
            <div class="flex flex-col justify-center">
                <span class="inline-block self-start px-3 py-1 bg-[#4D606C] text-white text-[10px] font-bold uppercase tracking-wider rounded-full mb-2">
                    ${blog.category || 'General'}
                </span>
                <h4 class="font-rethink text-sm sm:text-base font-bold text-[#1A1A1A] line-clamp-2 leading-snug group-hover:text-[#4D606C] transition-colors">
                    ${blog.title}
                </h4>
                <p class="font-rethink text-gray-400 text-[10px] mt-2 italic">
                    ${new Date(blog.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                </p>
            </div>
        `;
        container.appendChild(card);
    });
}

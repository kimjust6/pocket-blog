export function trackPostClick(post) {
    if (!post || typeof window === 'undefined' || typeof window.gtag !== 'function') return;
    window.gtag('event', 'click', {
        event_category: post.itemIsClimbing ? 'climbing_log' : 'blog_post',
        event_label: post.title || '',
    });
}

export function trackPageView(fullPath, title, locationHref) {
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
    window.gtag('event', 'page_view', {
        page_path: fullPath,
        page_title: title,
        page_location: locationHref,
    });
}

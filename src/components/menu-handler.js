(function() {
    const menuItems = document.querySelectorAll('.menu-item');
    const pages = document.querySelectorAll('.page');

    menuItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetPage = item.getAttribute('data-page');

            menuItems.forEach(mi => mi.classList.remove('active'));
            item.classList.add('active');

            pages.forEach(page => page.classList.remove('active'));
            const targetPageEl = document.getElementById(`page-${targetPage}`);
            if (targetPageEl) {
                targetPageEl.classList.add('active');
            }
        });
    });
})();


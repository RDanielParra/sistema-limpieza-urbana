;(function () {
  try {
    if (localStorage.getItem('slu_theme_v1') === 'dark') {
      document.documentElement.classList.add('dark')
    }
  } catch {
    // Ignorar si el almacenamiento local no está disponible
  }
})()

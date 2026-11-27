/* 小张便签官网 - 交互脚本
 * 纯原生实现，无第三方依赖；只额外请求一次版本号接口（失败则静默隐藏）。
 */
(function () {
  'use strict'

  var nav = document.getElementById('nav')
  var navToggle = document.querySelector('.nav-toggle')
  var navMenu = document.getElementById('navMenu')
  var qrModal = document.getElementById('qrModal')
  var qrImage = document.getElementById('qrImage')
  var qrHint = document.getElementById('qrHint')
  var lastFocused = null

  /* ---------- 导航：滚动阴影 ---------- */
  function onScroll() {
    if (!nav) return
    nav.classList.toggle('is-scrolled', window.scrollY > 8)
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  /* ---------- 导航：移动端菜单 ---------- */
  function closeMenu() {
    if (!navMenu || !navToggle) return
    navMenu.classList.remove('is-open')
    navToggle.setAttribute('aria-expanded', 'false')
  }

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', function () {
      var open = navMenu.classList.toggle('is-open')
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false')
    })

    navMenu.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeMenu()
    })

    document.addEventListener('click', function (event) {
      if (!navMenu.classList.contains('is-open')) return
      if (event.target.closest('.nav')) return
      closeMenu()
    })
  }

  /* ---------- 平滑滚动（锚点） ---------- */
  document.addEventListener('click', function (event) {
    var link = event.target.closest('a[href^="#"]')
    if (!link) return

    var id = link.getAttribute('href')
    if (!id || id === '#') return

    var target = document.querySelector(id)
    if (!target) return

    event.preventDefault()
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })

    if (history.replaceState) {
      history.replaceState(null, '', id)
    }
  })

  /* ---------- 二维码弹层 ---------- */
  function openQr(trigger) {
    if (!qrModal) return
    lastFocused = trigger || document.activeElement
    qrModal.hidden = false
    document.body.style.overflow = 'hidden'

    var closable = qrModal.querySelector('.qr-close')
    if (closable && closable.focus) closable.focus()
  }

  function closeQr() {
    if (!qrModal || qrModal.hidden) return
    qrModal.hidden = true
    document.body.style.overflow = ''

    if (lastFocused && lastFocused.focus) lastFocused.focus()
    lastFocused = null
  }

  document.addEventListener('click', function (event) {
    if (event.target.closest('[data-open-qr]')) {
      event.preventDefault()
      openQr(event.target.closest('[data-open-qr]'))
      return
    }

    if (event.target.closest('[data-close-qr]')) {
      event.preventDefault()
      closeQr()
    }
  })

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return
    if (qrModal && !qrModal.hidden) {
      closeQr()
      return
    }
    closeMenu()
  })

  /* 二维码图片缺失时降级为文字提示 */
  if (qrImage) {
    qrImage.addEventListener('error', function () {
      qrImage.hidden = true
      if (qrHint) qrHint.hidden = false
    })

    if (qrImage.complete && qrImage.naturalWidth === 0) {
      qrImage.hidden = true
      if (qrHint) qrHint.hidden = false
    }
  }

  /* ---------- 页脚版本号：读接口，失败就不显示 ---------- */
  var versionNodes = document.querySelectorAll('[data-version]')
  var versionWrap = document.getElementById('footerVersion')

  if (versionNodes.length && window.fetch) {
    fetch('https://api.corezhang.com/api/client/versions/latest')
      .then(function (res) {
        return res.json()
      })
      .then(function (payload) {
        var version = payload && payload.data && payload.data.version
        if (!version) return

        Array.prototype.forEach.call(versionNodes, function (node) {
          node.textContent = 'v' + version
        })
        if (versionWrap) versionWrap.hidden = false
      })
      .catch(function () {
        /* 接口不可用时保持隐藏，不影响页面其它功能 */
      })
  }

  /* ---------- 页脚年份 ---------- */
  var yearNodes = document.querySelectorAll('[data-year]')
  var currentYear = String(new Date().getFullYear())
  Array.prototype.forEach.call(yearNodes, function (node) {
    node.textContent = currentYear
  })

  /* ---------- Hero 日期 ---------- */
  var todayNodes = document.querySelectorAll('[data-today]')
  if (todayNodes.length) {
    var now = new Date()
    var label = now.getMonth() + 1 + ' 月 ' + now.getDate() + ' 日'
    Array.prototype.forEach.call(todayNodes, function (node) {
      node.textContent = label
    })
  }

  /* ---------- 滚动淡入 ---------- */
  var revealNodes = document.querySelectorAll('.reveal')
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (!revealNodes.length) return

  if (reduceMotion || !('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(revealNodes, function (node) {
      node.classList.add('is-visible')
    })
    return
  }

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  )

  Array.prototype.forEach.call(revealNodes, function (node, index) {
    node.style.transitionDelay = Math.min(index % 4, 3) * 60 + 'ms'
    observer.observe(node)
  })
})()

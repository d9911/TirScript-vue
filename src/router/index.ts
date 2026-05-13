import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/about',
      name: 'about',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/AboutView.vue'),
    },
    {
      path: '/img',
      name: 'img',
      // Ленивая загрузка (lazy loading) компонента Img.vue
      component: () => import('../views/Img.vue'),
    },
    {
      path: '/crop',
      name: 'ScissorsImg',
      component: () => import('../views/ScissorsImg.vue'),
    },
  ],
})

export default router

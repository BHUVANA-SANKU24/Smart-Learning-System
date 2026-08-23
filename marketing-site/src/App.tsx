import { useEffect, useState } from 'react'
import { Routes, Route } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import CustomCursor from './components/CustomCursor'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import { onLaunchChange } from './lib/launch'

const EASE = [0.16, 1, 0.3, 1] as const

function App() {
  const [launching, setLaunching] = useState(false)

  useEffect(() => onLaunchChange(setLaunching), [])

  return (
    <>
      <CustomCursor />
      <motion.div
        animate={{ opacity: launching ? 0.4 : 1, scale: launching ? 0.985 : 1, y: launching ? -6 : 0 }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        </Routes>
      </motion.div>

      <AnimatePresence>
        {launching && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="pointer-events-none fixed inset-0 z-[300] bg-paper"
          />
        )}
      </AnimatePresence>
    </>
  )
}

export default App

import Navbar from '../components/Navbar'
import Hero from '../components/Hero'
import ProductShowcase from '../components/ProductShowcase'
import HowItWorks from '../components/HowItWorks'
import Features from '../components/Features'
import DemoVideo from '../components/DemoVideo'
import InteractiveDemo from '../components/InteractiveDemo'
import CaseStudy from '../components/CaseStudy'
import Metrics from '../components/Metrics'
import About from '../components/About'
import Footer from '../components/Footer'

export default function Home() {
  return (
    <div className="min-h-screen">
      <Navbar variant="full" />
      <main>
        <Hero />
        <ProductShowcase />
        <HowItWorks />
        <Features />
        <DemoVideo />
        <InteractiveDemo />
        <CaseStudy />
        <Metrics />
        <About />
      </main>
      <Footer />
    </div>
  )
}

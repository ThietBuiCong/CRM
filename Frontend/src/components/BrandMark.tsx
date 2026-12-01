import logo from '@/assets/logo.png'

export default function BrandMark({ className = 'size-9' }: { className?: string }) {
  return <img src={logo} alt="" className={`${className} shrink-0 rounded-xl bg-white object-contain`} />
}

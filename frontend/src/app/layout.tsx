import "./globals.css";
import {Header,Footer} from "../components/Shell";
export const metadata={title:{default:"Clarity Intelligence | Independent Gambling Research",template:"%s · Clarity Intelligence"},description:"Independent iGaming research, operator directories, comparison tools, player safety, and evidence-led intelligence.",robots:{index:false,follow:false}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><Header/>{children}<Footer/></body></html>}

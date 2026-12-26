import Hero from '@/components/home/hero/Hero';
import Collections from '@/components/home/Collections';
import Featured from '@/components/home/Featured';
import HowTo from '@/components/home/HowTo';
import Visit from '@/components/home/Visit';

export default function Home() {
    return (
        <>
            <main>
                <Hero />
                <Collections />
                <Featured />
                <HowTo />
            </main>
            <Visit />
        </>
    );
}

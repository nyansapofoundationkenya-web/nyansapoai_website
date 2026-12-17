// app/careers/page.tsx
import Link from "next/link"
import Image from "next/image"
import { ArrowRight, MapPin, ExternalLink, XCircle } from "lucide-react"

// Define the green color
const brandGreen = "#4caf50"

// Job listings data
const jobs = [
  {
    id: "communications-intern",
    title: "Communications Intern",
    category: "Marketing & Communications",
    location: "Nairobi (hybrid, with occasional school visits)",
    description:
      "We are looking for a Communications Intern to help us tell the story of our work to parents, schools, partners and funders. You will create content for our social media channels, website and newsletters, and support our campaigns to reach parents using Hekima Learning and Stadi Learn at home. This is a hands-on role for someone early in their career who wants practical experience in communications for a mission-driven technology organisation.",
    isOpen: true,
    applicationUrl:
      "https://docs.google.com/forms/d/1FVc3v2XyrzfgsGYqI3Cc8VCmtVduiXGbIjK4x_zGnoU/viewform",
  },
  {
    id: "education-lead",
    title: "Education Lead",
    category: "Education & Curriculum",
    location: "Nairobi, Kenya (hybrid, with fieldwork across Kenya)",
    description:
      "We are looking for a seasoned Education Lead with a strong formal background in education and classroom practice to anchor the pedagogical integrity of our products and programmes. You will be the bridge between real Kenyan classrooms and our AI, product and engineering teams, making sure every assessment, phonics activity, maths module and teacher insight is grounded in sound learning science, aligned with the CBC and TaRL frameworks, and built for the realities of underserved schools.",
    isOpen: true,
    applicationUrl:
      "https://docs.google.com/forms/d/1_vOBliUMti6dYSBduP-J_UewR8Zq34QhOhD20ikQqf0/viewform",
  },
  {
    id: "project-assistant-kitui",
    title: "Project Assistant – Learning Lab (Kitui East)",
    category: "Programmes & Field Operations",
    location: "Nyansapo Learning Lab, Kitui East, Kitui County",
    description:
      "We are looking for a Project Assistant based at our Learning Lab in Kitui East. You will support the Operations Lead to run our projects in the area: helping schools and teachers use our apps, running youth training and holiday camps, keeping project data up to date and managing the Learning Lab day to day. The Learning Lab is a community hub where schools, teachers, learners and young people in Kitui East come to learn, use technology and build skills.",
    isOpen: true,
    applicationUrl:
      "https://docs.google.com/forms/d/1axEmUWzD293W5kQyQt76B2uBSyWa_HHCzuOxf8brZ40/viewform",
  },
  {
    id: "project-assistant-mt-elgon",
    title: "Project Assistant (Mt. Elgon)",
    category: "Programmes & Field Operations",
    location: "Mt. Elgon (school-based)",
    description:
      "We are looking for a Project Assistant based in Mt. Elgon to support our work in schools and communities. You will be our day-to-day presence in the field: visiting schools, supporting teachers to use our apps, running learner assessments and making sure data and devices are in good order. Mt. Elgon is a new region for Nyansapo AI in 2027. You will help us set up and build relationships with our first schools in the area.",
    isOpen: true,
    applicationUrl:
      "https://docs.google.com/forms/d/1axEmUWzD293W5kQyQt76B2uBSyWa_HHCzuOxf8brZ40/viewform",
  },
  {
    id: "project-assistant-nairobi",
    title: "Project Assistant (Nairobi)",
    category: "Programmes & Field Operations",
    location: "Nairobi (school-based, including Mukuru)",
    description:
      "We are looking for a Project Assistant based in Nairobi to support our work in schools and communities. You will be our day-to-day presence in the field: visiting schools, supporting teachers to use our apps, running learner assessments and making sure data and devices are in good order. In Nairobi you will support government schools using Hekima Learning on tablets, and our work in Mukuru.",
    isOpen: true,
    applicationUrl:
      "https://docs.google.com/forms/d/1axEmUWzD293W5kQyQt76B2uBSyWa_HHCzuOxf8brZ40/viewform",
  },
]

export default function CareersPage() {
  return (
    <main className="pt-20 bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-background py-24 md:py-32">
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7">
              <span
                className="inline-block py-1 px-3 rounded-full text-sm font-medium mb-6"
                style={{
                  backgroundColor: `${brandGreen}20`,
                  color: brandGreen,
                }}
              >
                Careers at Nyansapo AI
              </span>
              <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-foreground tracking-tighter leading-[1.1] mb-8">
                Help Us Unlock Every Child&apos;s{" "}
                <span className="italic" style={{ color: brandGreen }}>
                  Potential.
                </span>
              </h1>
              <p className="text-xl md:text-2xl text-muted-foreground leading-relaxed max-w-2xl font-light">
                We&apos;re building AI-powered assessment tools that deliver measurable reading and math gains for
                children across Africa. Join a passionate, multidisciplinary team working at the intersection
                of technology, education, and impact.
              </p>
            </div>
            <div className="lg:col-span-5 relative">
              <div className="aspect-square rounded-2xl overflow-hidden shadow-2xl rotate-3 hover:rotate-0 transition-transform duration-500">
                <Image
                  src="/imgs/gallery/2.jpg"
                  alt="African children learning with digital tablets in classroom"
                  width={600}
                  height={600}
                  className="w-full h-full object-cover"
                />
              </div>
              <div
                className="absolute -bottom-6 -left-6 p-6 rounded-xl shadow-2xl max-w-[240px] text-white"
                style={{ backgroundColor: brandGreen }}
              >
                <p className="text-sm font-medium italic">
                  &quot;Education is the most powerful weapon which you can use to change the world.&quot;
                </p>
              </div>
            </div>
          </div>
        </div>
        {/* Background Accent */}
        <div className="absolute top-0 right-0 w-1/3 h-full bg-muted -z-10 translate-x-1/4 skew-x-12"></div>
      </section>

      {/* Job Listings */}
      <section className="py-24 bg-background">
        <div className="max-w-7xl mx-auto px-6">
          <div className="mb-16">
            <h2 className="text-4xl font-headline font-bold tracking-tight mb-4 text-foreground">
              Open Positions
            </h2>
            <div className="h-1 w-20" style={{ backgroundColor: brandGreen }}></div>
          </div>

          <div className="space-y-4">
            {jobs.map((job) => (
              <div
                key={job.id}
                className={`group bg-card hover:bg-accent/5 transition-all p-8 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-6 border border-border ${
                  !job.isOpen ? "opacity-80" : ""
                }`}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-widest" style={{ color: brandGreen }}>
                      {job.category}
                    </span>
                    <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {job.location}
                    </span>
                  </div>
                  <h3 className="text-2xl font-headline font-bold mb-3 text-foreground">
                    {job.title}
                  </h3>
                  <p className="text-muted-foreground line-clamp-2 max-w-2xl">
                    {job.description}
                  </p>
                  {!job.isOpen && (
                    <div className="mt-3">
                      <span className="inline-flex items-center gap-2 text-sm font-medium text-red-600 bg-red-50 px-3 py-1 rounded-full">
                        <XCircle className="w-4 h-4" />
                        This position is now closed
                      </span>
                    </div>
                  )}
                </div>
                {job.isOpen ? (
                  <a
                    href={job.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 font-bold text-[#4caf50] group-hover:gap-4 transition-all"
                  >
                    Apply Now <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <div className="flex items-center gap-2 font-bold text-muted-foreground bg-muted px-6 py-2 rounded-lg cursor-not-allowed">
                    <XCircle className="w-4 h-4" />
                    Applications Closed
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
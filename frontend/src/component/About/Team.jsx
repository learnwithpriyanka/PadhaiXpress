import React from "react";
import "./About.css";

const teamMembers = [
  {
    name: "Priyanka Kumari",
    role: "Project Manager & Developer",
    bio: "Leads technical development and project architecture for PadhaiXpress.",
    image: "/media/image/priyanka.jpg",
    links: {
      linkedin: "https://www.linkedin.com/in/priyanka-kumari-b91791341/",
      github: "https://github.com/learnwithpriyanka"
    }
  },
  {
    name: "Nikhil Kumar",
    role: "Vision & Product Architect",
    bio: "Leads the vision, product strategy, and platform development of PadhaiXpress.",
    image: "/media/image/nikhil.jpg",
    links: {
      linkedin: "https://www.linkedin.com/in/nikhil-gupta-a99947220?utm_source=share&utm_campaign=share_via&utm_content=profile&utm_medium=android_app",
      github: "#",
      youtube: "https://youtube.com/@nikhilinklu?si=HUWamUU01vDN1dhM"
    }
  },
  {
    name: "Navnit Kumar",
    role: "Leader & Developer",
    bio: "Drives engineering leadership, full-stack integration, and performance.",
    image: "/media/image/navnit.jpg",
    links: {
      linkedin: "https://www.linkedin.com/in/navnit-kumar-2b3564284?utm_source=share&utm_campaign=share_via&utm_content=profile&utm_medium=android_app",
      github: "https://github.com/NavnitRicky",
      instagram: "https://www.instagram.com/rickysingh227?igsh=MjVjYnI2djl3MGVk",
      youtube: "https://youtube.com/@collegelife_ricky?si=GovVNMgB8Gytc4TI"
    }
  },
   {
    name: "Harshita Kumari",
    role: "Content Creator & Brand Promoter",
    bio: "Drives PadhaiXpress's online presence through creative reels and campaigns.",
    image: null,
    links: {
      linkedin: "https://www.linkedin.com/in/harshita-tiwari-781b16343/",
      
      instagram: "https://www.instagram.com/harrshita._af?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw==",
      
    }
  },
  
  {
    name: "Gautam Kumar",
    role: "Finance & Accounts Lead",
    bio: "Manages accounts, payments, and financial records for PadhaiXpress.",
    image: "/media/image/Gautam.jpg",
    links: {
      linkedin: "https://www.linkedin.com/in/gautam-kumar24"
    }
  },
  
  {
    name: "Prachi Kumari",
    role: "Data Collector",
    bio: "Curates academic syllabi, workbook sets, and study resource data.",
    image: "/media/image/prachi.jpg",
    links: {}
  },
  
];

const initialsOf = (name) => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

function Team() {
  const [brokenImages, setBrokenImages] = React.useState({});

  return (
    <section id="team-section" className="team-container-bg">
      <div className="team-container-inner">
        <div className="about-section-header">
          <span className="section-subtitle">The Team</span>
          <h2 className="section-title">Meet Our Creators & Leaders</h2>
          <p className="section-desc">The team behind PadhaiXpress, serving KL University students in Vijayawada.</p>
        </div>

        <div className="team-grid-modern">
          {teamMembers.map((member, index) => (
            <div className="team-card-modern glass-panel" key={index}>
              <div className="team-avatar-frame">
                {member.image && !brokenImages[member.name] ? (
                  <img
                    src={member.image}
                    alt={member.name}
                    className="team-avatar-img"
                    width="260"
                    height="260"
                    loading="lazy"
                    decoding="async"
                    onError={() => setBrokenImages((prev) => ({ ...prev, [member.name]: true }))}
                  />
                ) : (
                  <div className="team-avatar-img team-avatar-initials" role="img" aria-label={member.name}>
                    {initialsOf(member.name)}
                  </div>
                )}
                <div className="avatar-ring-glow"></div>
              </div>

              <div className="team-info-body">
                <h3 className="team-member-name">{member.name}</h3>
                <span className="team-member-role">{member.role}</span>
                <p className="team-member-bio">{member.bio}</p>

                {/* Social Icons */}
                <div className="team-social-links">
                  {member.links.linkedin && (
                    <a
                      href={member.links.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="team-social-btn"
                      title="LinkedIn"
                      aria-label="LinkedIn"
                    >
                      <i className="fa-brands fa-linkedin-in"></i>
                    </a>
                  )}

                  {member.links.github && member.links.github !== "#" && (
                    <a
                      href={member.links.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="team-social-btn"
                      title="GitHub"
                      aria-label="GitHub"
                    >
                      <i className="fa-brands fa-github"></i>
                    </a>
                  )}

                  {member.links.instagram && (
                    <a
                      href={member.links.instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="team-social-btn"
                      title="Instagram"
                      aria-label="Instagram"
                    >
                      <i className="fa-brands fa-instagram"></i>
                    </a>
                  )}

                  {member.links.youtube && (
                    <a
                      href={member.links.youtube}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="team-social-btn"
                      title="YouTube"
                      aria-label="YouTube"
                    >
                      <i className="fa-brands fa-youtube"></i>
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Team;

// 이용약관 · 개인정보처리방침 영어판 (#145) — 번역본이며 한국어 원문(src/lib/legal.ts)이 우선합니다.
// 한국어판을 고치면 여기도 같은 섹션 id 로 함께 고쳐 주세요.
import type { LegalDoc } from "./legal";

export const TERMS_EN: LegalDoc = {
  title: "Terms of Service",
  intro: "These terms set out the conditions for using LFTALL (the \"Service\") and the rights and obligations of members, teams and clans.",
  sections: [
    {
      id: "t1",
      title: "Article 1 (Purpose)",
      p: [
        "These terms govern the rights, obligations and responsibilities between the operator of LFTALL (the \"Operator\") and members in connection with the use of LFTALL, an esports recruiting and team-matching service provided by the Operator.",
      ],
    },
    {
      id: "t2",
      title: "Article 2 (Definitions)",
      list: [
        "\"Member\" means a person who agrees to these terms and creates an account. Members are divided into player members and team members according to the role chosen at sign-up.",
        "\"Team\" means a member or organization that runs a professional or amateur team and posts listings.",
        "\"Clan\" means an amateur gaming community run on a Discord server and registered after review by the Operator.",
        "\"Listing\" means a post that a team publishes on the Service to recruit players or staff.",
        "\"Request\" means telling another member that you want to take part, such as applying to a listing, requesting to join a clan, or requesting a clan war or a merc spot.",
        "\"Clan war\" means the feature in which registered clans play matches and their ratings change according to the results.",
      ],
    },
    {
      id: "t3",
      title: "Article 3 (Posting and Amendment of the Terms)",
      p: [
        "The Operator posts these terms at the bottom of the Service.",
        "The Operator may amend these terms within the limits of applicable law. Amendments are announced through a Service notice and by email 7 days before they take effect (30 days for changes unfavorable to members). If a member does not object by the effective date, the member is deemed to have agreed to the amendment.",
      ],
    },
    {
      id: "t4",
      title: "Article 4 (Sign-up and Accounts)",
      list: [
        "You can sign up with a Google account, a Discord account or an email address.",
        "Children under 14 cannot sign up.",
        "Each person may create only one account, and may not sign up with someone else's information or transfer or lend an account.",
        "Team members must register team information before posting listings, and receive a \"Verified\" mark after passing the Operator's verification review.",
        "Some features, such as application alerts and clan war requests, require a linked Discord account.",
      ],
    },
    {
      id: "t5",
      title: "Article 5 (What the Service Provides)",
      list: [
        "Posting and searching team listings for players and staff",
        "Creating and publishing player profiles (position, tier, career, etc.) and searching for players",
        "Applying to listings and managing applicants",
        "Clan registration, join requests, clan wars and the war board (finding opponents and mercs)",
        "Notices about requests and results through site notifications and Discord DMs",
        "The Service is a platform that helps members connect; the Operator is not a party to any employment contract or team activity.",
      ],
    },
    {
      id: "t6",
      title: "Article 6 (Requests and Contact Visibility)",
      p: [
        "When a member sends a request on another member's listing or post, the receiving member can see the requester's profile and Discord username. The receiving member's Discord is shown to the requester after the request is accepted.",
        "If the requester cancels the request or the post closes, the requester's Discord is hidden again. However, the Operator cannot stop the other party from keeping information they have already seen, so please make sure you understand what is shared before sending a request.",
        "Contact details in listings and profiles are not shown to users who are not logged in.",
      ],
    },
    {
      id: "t7",
      title: "Article 7 (Clans and Clan Wars)",
      list: [
        "Only members who own the Discord server or have administrator permission on it can register a clan, and clans are published after review by the Operator.",
        "A member can belong to only one clan per game.",
        "A clan war result becomes final when both sides report the same result. If the results differ or a no-show is reported, the Operator decides based on the submitted evidence, and the decision is reflected in ratings.",
        "If a falsified lineup or playing on someone else's account (boosting, alternate accounts, etc.) is confirmed, the match is voided and sanctions may be applied to the clan or member.",
      ],
    },
    {
      id: "t8",
      title: "Article 8 (Member Obligations)",
      p: ["Members must not do any of the following."],
      list: [
        "Posting fake listings, entering false career or tier information, or impersonating another person or organization",
        "Brokering or advertising transactions that violate game publishers' terms, such as rank boosting, account trading or cheat programs",
        "Asking for payment or deposits outside the Service, or using contact details to send spam or ads",
        "Defaming, discriminating against or harassing other members, or collecting or disclosing their personal information without permission",
        "Scraping the Service in bulk by automated means or interfering with its operation",
      ],
    },
    {
      id: "t9",
      title: "Article 9 (Management of Posts)",
      p: [
        "The rights to and responsibility for listings, profiles and posts belong to the member who wrote them. The Operator may display posts to the extent necessary to run and promote the Service.",
        "The Operator may hide, close or delete reported posts or posts that violate Article 8 without prior notice, and informs the author and the reporter of the outcome.",
      ],
    },
    {
      id: "t10",
      title: "Article 10 (Restrictions on Use)",
      p: [
        "If a member violates these terms, the Operator may restrict their use with a warning, a temporary suspension (1, 7 or 30 days) or a permanent suspension. The Operator decides based on the severity and repetition of the violation, and gives notice of the reason and duration by email or site notification.",
        "A member who disagrees with a restriction may file an objection through the contact address within 30 days of receiving the notice.",
      ],
    },
    {
      id: "t11",
      title: "Article 11 (Withdrawal)",
      p: [
        "Members can withdraw at any time from the settings page. On withdrawal, profile and account information is destroyed according to the Privacy Policy. Requests already sent to other members and clan war records may remain with the nickname hidden, so that the other party's records are preserved.",
      ],
    },
    {
      id: "t12",
      title: "Article 12 (Limitation of Liability)",
      list: [
        "The Operator is not responsible for hiring, contracts, financial transactions or team activities between members.",
        "The Operator does not guarantee the accuracy of career, tier, team or clan information entered by members. The verified mark means only that the Operator checked the submitted documents; it does not guarantee the trustworthiness of the organization.",
        "The Operator is not liable when it cannot provide the Service for reasons beyond its control, such as natural disasters or outages of external services like Discord or Google.",
      ],
    },
    {
      id: "t13",
      title: "Article 13 (Dispute Resolution)",
      p: [
        "Disputes concerning these terms and the use of the Service are governed by the laws of the Republic of Korea, and any lawsuit shall be filed with the competent court under the Korean Civil Procedure Act.",
      ],
    },
    {
      id: "t14",
      title: "Addendum (Operator Information)",
      p: ["Operator: LFTALL operator", "Contact: contact@lftall.com"],
    },
  ],
};

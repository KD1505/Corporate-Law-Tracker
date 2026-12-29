import {leg,ca} from "./lessons-1.mjs";
const fs=(s,t)=>leg("Financial Services and Markets Act 2000, s "+s+(t?" ("+t+")":""),"ukpga/2000/8/section/"+s,"15 July 2026");
const sc=(s,t)=>leg("Subsidy Control Act 2022, s "+s+(t?" ("+t+")":""),"ukpga/2022/23/section/"+s,"1 January 2024");
export default [
{
 id:"share-exchange-value",deal:"prologis-segro",area:"Public M&A",level:"Foundation",
 title:"What is an all-share offer really worth?",
 standfirst:"SEGRO’s shareholders were offered 0.0920 of a Prologis share for each share they owned, or a mix of cash and fewer shares. The headline was £14bn. This lesson shows how that number moves every day, who carries the risk, and how to advise a holder who has to choose.",
 outcomes:["Turn an exchange ratio into a price and back again","Find the point at which a cash alternative becomes the better choice","Explain what a fixed ratio does to the risk each side takes"],
 facts:[
  ["The share offer","0.0920 new Prologis shares for each SEGRO share","Prologis announcement, August 2026","https://ir.prologis.com/news-events/press-releases/detail/1049/prologis-announces-recommended-acquisition-of-segro-plc"],
  ["The headline value","1,031.7p per SEGRO share, or about £14.0bn","SEGRO announcement summary","https://www.investegate.co.uk/announcement/rns/segro--sgro/recommended-combination/9702353"],
  ["The partial cash alternative","258p in cash and 0.0690 new Prologis shares, with a cap of about £3.5bn on the total cash","Prologis announcement, August 2026","https://ir.prologis.com/news-events/press-releases/detail/1049/prologis-announces-recommended-acquisition-of-segro-plc"],
  ["Stage","SEGRO’s shareholders approved the scheme on 28 September 2026. The CMA had invited comments but had not opened a formal inquiry when we checked","CMA case page","https://www.gov.uk/cma-cases/prologis-slash-segro-merger-inquiry"]],
 sections:[
  {h:"A ratio is not a price",p:["In a cash offer the bidder promises an amount of money. In a share offer it promises a **number of shares**. The value of that promise depends on the bidder’s share price and, here, on the exchange rate between dollars and pounds as well.","The headline value is a photograph. It uses one share price and one exchange rate on one day. Between announcement and completion, which may be many months where regulators are involved, both will move. The ratio will not, unless the terms say so."]},
  {h:"Who carries the risk",p:["With a **fixed ratio**, target shareholders carry the risk that the bidder’s shares fall, and enjoy the gain if they rise. The bidder knows exactly how many shares it will issue.","With a **fixed value**, the number of shares changes so that the holder receives a set amount. The bidder’s own shareholders then carry the risk of being diluted if their share price falls.","A **collar** shares the risk by fixing the ratio only within a band of prices. You need to know which of these you are looking at before you can say whether an offer is generous."]},
  {h:"What the cash alternative adds",p:["A partial cash alternative lets a holder swap part of the uncertain value for a certain amount. The SEGRO terms replace a quarter of the shares (0.0230 of the 0.0920) with a fixed 258p.","The cash is limited. The announcement says that elections above the basic entitlement are scaled back if the total exceeds the cap. A holder who wants more cash than their basic share can ask for it, but cannot rely on getting it."]},
  {h:"The legal frame",p:["The deal is a scheme, so the court meeting test in section 899 of the Companies Act 2006 applies: a majority in number representing 75% in value of those voting. The explanatory statement must explain the effect of the arrangement and any material interests of the directors (section 897). Section 900 allows the court to provide for the bidder’s shares to be allotted under a scheme for reconstruction or amalgamation.","Does a choice between shares and cash split the members into separate classes? Usually the question is whether their **rights** are so different that they cannot sensibly consult together. If every holder is offered the same choice, a different personal preference is not a different right."]}],
 worked:{h:"Worked example: 10,000 SEGRO shares",
  p:["We use the published ratio and headline price only. We ignore tax, dealing costs and dividends. “P” is the price of one Prologis share in pence."],
  steps:[
   ["Find the Prologis price behind the headline.","1,031.7 ÷ 0.0920 = about **11,214p**, or £112.14 for each Prologis share."],
   ["Value the all-share choice.","10,000 × 0.0920 = 920 Prologis shares. At £112.14 they are worth about £103,170."],
   ["Value the mixed choice.","10,000 × £2.58 = £25,800 in cash, plus 690 shares worth about £77,377. The total is about £103,177. At the headline price the two are almost the same, which is how the terms were designed."],
   ["Move the price down by 10%.","P is about 10,093p. All shares: 0.0920 × 10,093 = **928.5p**. Mixed: 258 + (0.0690 × 10,093) = **954.4p**. The mixed choice is ahead by about 26p a share."],
   ["Move it up by 10%.","P is about 12,336p. All shares: **1,134.9p**. Mixed: **1,109.2p**. Now the shares are ahead by about 26p."],
   ["Find the break-even.","The choices are equal when 0.0230 × P = 258, so P = about **11,217p**. Below that, the cash helps. Above it, the cash costs you."]],
  conclusion:"The cash alternative does not make the offer better or worse on day one. It gives the holder a cushion against a fall, paid for by giving up a quarter of any rise. The right choice depends on what the holder needs, and not on which number looks bigger."},
 mistake:["Adding figures that measure different things","Prologis described the deal as worth about $18.8bn and the UK announcement says about £14.0bn. Those are the same offer in two currencies, not two prices. Prologis also has a £3.6bn loan commitment. That is a source of funds. Do not add it to the value of the offer."],
 law:[ca(897,"explanatory statement"),ca(899),ca(900,"allotment of shares")],
 limits:"We did not read the full Rule 2.7 announcement or scheme document. The Prologis share price is worked out from the ratio and the headline value, and is not a quoted price."
},
{
 id:"squeeze-out",deal:"ep-ids-royal-mail",area:"Public M&A",level:"Intermediate",
 title:"80% is not 90%: the squeeze-out arithmetic",
 standfirst:"When EP Group’s offer for Royal Mail’s parent went unconditional in April 2025, it could count 80.06% of the shares. It still could not force out the rest. This lesson uses the real acceptance figures to show which shares count, and which do not.",
 outcomes:["Identify the shares “to which the offer relates”","Calculate whether a bidder has reached the squeeze-out threshold","Compare the thresholds in an offer and a scheme"],
 facts:[
  ["The offer","360p in cash per share, plus dividends of 10p, by a takeover offer and not a scheme","Government deed of undertaking","https://data.parliament.uk/DepositedPapers/Files/DEP2024-0823/2024-12-16-HMG_DBT_Deed_of_Undertaking.pdf"],
  ["Shares in issue","958,293,475","Offer declared unconditional, 30 April 2025","https://idsoffer.shareview.info/docs/offer_declared_unconditional.pdf"],
  ["Valid acceptances","503,071,725 shares, or about 52.49%","Offer declared unconditional, 30 April 2025","https://idsoffer.shareview.info/docs/offer_declared_unconditional.pdf"],
  ["Bought from VESA","264,138,365 shares, or 27.56%. VESA was already connected with the bidder","Offer declared unconditional, 30 April 2025","https://idsoffer.shareview.info/docs/offer_declared_unconditional.pdf"],
  ["Status","Completed in 2025. We use it because the acceptance figures are public and exact","CorpLawTracker dossier","https://www.corplawtracker.com/uk/deals/ep-ids-royal-mail.html"]],
 sections:[
  {h:"Two ways to buy a public company",p:["In a **scheme**, the target’s members vote and the court’s order binds everyone. A bidder gets all the shares or none.","In a **takeover offer**, the bidder makes an offer to each shareholder, who accepts or does not. The bidder can end up with control but not with everything. It then has a minority that can attend meetings, vote against resolutions and complain about how the company is run.","Chapter 3 of Part 28 of the Companies Act 2006 solves the last part of that problem. Above a high threshold, the bidder can buy the remaining shares without the holders’ consent. This is known as squeeze-out."]},
  {h:"The threshold",p:["Section 979(2) lets the bidder serve a notice if, **by virtue of acceptances of the offer**, it has acquired or unconditionally contracted to acquire:",
   {ul:["at least 90% in value of **the shares to which the offer relates**, and","if they are voting shares, at least 90% of the voting rights those shares carry."]},
   "Everything turns on the phrase in bold. Section 974(2) defines a takeover offer as an offer for all the shares, or all the shares of a class, **other than shares that at the date of the offer are already held by the offeror**. Shares the bidder already has, or has contracted to buy, are outside the calculation. So are shares held by its associates (sections 975 and 977). They cannot help it reach 90%."]},
  {h:"Time limits and the reverse right",p:["The notice must normally be given within three months beginning with the day after the last day on which the offer can be accepted (section 980(2)).","A minority shareholder has a matching right. Under section 983, a holder who did not accept can require the bidder to buy their shares once the bidder has 90% of all the voting shares. This is known as sell-out. Notice the difference: sell-out counts **all** the bidder’s shares, including those bought outside the offer. The two rights can therefore arise at different times."]},
  {h:"Why a bidder would choose an offer",p:["If 90% is so hard to reach, why not always use a scheme? A scheme needs 75% by value of those voting, and the bidder’s own shares usually cannot vote with the other members. A bidder that already holds a large stake, or that faces an organised opponent, may prefer an offer that can become unconditional at just over 50%. It accepts the risk of a minority in exchange for a better chance of control."]}],
 worked:{h:"Worked example: could Bidco squeeze out on 30 April 2025?",
  p:["We assume that the shares VESA held were outside the offer. The offer was described as being for the shares not already owned or controlled by VESA."],
  steps:[
   ["Add up what Bidco could count towards control.","503,071,725 accepted + 264,138,365 from VESA = 767,210,090. That is **80.06%** of the company."],
   ["Find the shares to which the offer related.","958,293,475 − 264,138,365 = **694,155,110**."],
   ["Work out 90% of those shares.","0.9 × 694,155,110 = **624,739,599**."],
   ["Compare the acceptances.","503,071,725 ÷ 694,155,110 = **72.47%**. This is below 90%."],
   ["Measure the gap.","624,739,599 − 503,071,725 = about **121.7 million** more acceptances needed."],
   ["Check sell-out separately.","A holder’s right under section 983 needs the bidder to have 90% of **all** the voting shares. 80.06% does not reach that either."]],
  conclusion:"Bidco had control and enough votes to pass any special resolution, but no right to compel the rest. That is why its announcement warned that the shares would lose their listing, and said that it intended to use squeeze-out if it reached 90% later."},
 mistake:["Dividing by the wrong number","People take the 80.06%, subtract it from 90% and conclude that the bidder needed another 10% of the company. The statutory fraction has a different top and bottom. The top is acceptances of the offer. The bottom is the shares to which the offer relates. On those figures the bidder needed about 12.7% of the whole company in new acceptances, not 9.94%."],
 law:[ca(974,"takeover offer"),ca(975,"shares already held"),ca(977,"associates"),ca(979,"squeeze-out"),ca(980,"notices"),ca(983,"sell-out"),ca(984,"sell-out notices"),ca(899,"scheme")],
 limits:"We have not confirmed how the compulsory acquisition was finally carried out. The Act has further rules on shares bought during the offer period and on associates, which this example does not need."
},
{
 id:"insurance-change-in-control",deal:"chesnara-metlife-uk",area:"Financial regulation",level:"Intermediate",
 title:"Buying a regulated company: approval before completion",
 standfirst:"Chesnara has agreed to buy MetLife’s closed UK life insurance company. It cannot complete until a regulator has approved it as an owner. This lesson explains the change in control process, the clock, and why “signing” and “closing” are so far apart.",
 outcomes:["Decide whether a buyer needs approval under Part XII of FSMA","Calculate an assessment period, including an interruption","Explain why signing and completion are separate events"],
 facts:[
  ["The deal","Chesnara to buy all the shares in MetLife UK Limited","Chesnara announcement, November 2026","https://www.chesnara.co.uk/news-and-press-releases/news-story-listing/news-year/acquisition-of-metlife-uk-limited"],
  ["The business","About 18,000 policies and £1.7bn of assets under administration. Closed to new business in 2017","Chesnara announcement, November 2026","https://www.chesnara.co.uk/news-and-press-releases/news-story-listing/news-year/acquisition-of-metlife-uk-limited"],
  ["Timing","Completion expected in the first half of 2027, subject to UK regulatory approval","Chesnara announcement, November 2026","https://www.chesnara.co.uk/news-and-press-releases/news-story-listing/news-year/acquisition-of-metlife-uk-limited"],
  ["Price","Not stated. Chesnara says it is subject to adjustment and not expected to be material","Chesnara announcement, November 2026","https://www.chesnara.co.uk/news-and-press-releases/news-story-listing/news-year/acquisition-of-metlife-uk-limited"]],
 sections:[
  {h:"Why the regulator cares who owns an insurer",p:["A life insurance customer pays now for a promise that may last for decades. If the insurer is sold, the customer keeps the promise but gets a new owner behind it. Regulation therefore looks at the owner as well as the firm.","This deal is a sale of shares. The insurer stays the same legal person and keeps its policies. That is different from an insurance business transfer, which moves policies from one insurer to another and needs a court order under Part VII of the same Act. Say which one you mean. They have different timetables, documents and rights for customers."]},
  {h:"Who must notify",p:["Under section 178(1) of the Financial Services and Markets Act 2000, a person who **decides to acquire or increase control** over a UK authorised person must give the regulator written notice **before** making the acquisition. The regulator is the PRA if it supervises the firm, and otherwise the FCA.","A person acquires control on reaching 10% or more of the shares or voting power in the firm or its parent, or a smaller holding that gives significant influence over its management (section 181). Moving through 20%, 30% or 50% is an increase in control and needs a new notice (section 182). Holdings of people acting in concert are added together (section 178(2)).","The rule looks up the chain. Anyone holding 10% or more of the **buyer’s** parent may also become a controller of the target."]},
  {h:"What the regulator asks",p:["The regulator must consider the suitability of the buyer and the financial soundness of the deal (section 185). It can object only on the grounds in section 186 or because the information is incomplete. In plain words, the grounds are:",
   {ul:["the buyer’s reputation","the reputation, knowledge, skills and experience of the people who will run the business","the buyer’s financial soundness","whether the firm can still meet its prudential requirements","whether the new group can be supervised effectively","any reasonable grounds to suspect money laundering or terrorist financing"]},
   "The regulator must ignore the economic needs of the market. It cannot refuse because it would have preferred another buyer."]},
  {h:"The clock and the penalty",p:["The regulator has **60 working days**, beginning with the day on which it acknowledges receipt of the notice (section 189(1)). It can stop the clock once, by a written request for information made no later than the 50th working day (section 190). The pause is normally up to 20 working days, and up to 30 in some cases involving buyers outside the UK or outside UK supervision.","If the period ends without a decision or a notice that the application is incomplete, approval is treated as given (section 189(6)). Approval lasts for the period the regulator states, or one year if it states none (section 191).","Completing before approval is a criminal offence (section 191F). So is failing to notify at all."]}],
 worked:{h:"Worked example: when could the parties complete?",
  p:["The dates are invented to show the method. Suppose the regulator acknowledges a notice on Monday 1 February 2027. Part XII counts only bank holidays in **England and Wales**: 26 and 29 March and 3 May matter here."],
  steps:[
   ["Count the assessment period.","Day one is 1 February. Day 60 is **27 April 2027**."],
   ["Find the last day for a clock-stopping request.","Day 50 is **13 April 2027**."],
   ["Add one interruption.","Suppose the clock stops for the full 20 working days. The end moves to **26 May 2027**."],
   ["Add the steps between approval and closing.","The sale agreement will give the parties a few business days after the last condition is met. Completion in early June is realistic."],
   ["Compare the announcement.","The buyer expects the first half of 2027. On these dates it fits, with about a month to spare. If the acknowledgement had come at the end of March, it would be tight."]],
  conclusion:"The date that matters is the day the regulator **acknowledges** receipt, and not the day the parties signed. The quality of the notice controls the timetable more than the length of the statutory period."},
 mistake:["Using one rule for every working-day calculation","Merger control under the Enterprise Act stops the clock for a bank holiday in any part of the UK. Part XII of FSMA counts only bank holidays in England and Wales (section 191G). A timetable that runs both processes needs two calendars. Look up the definition each time."],
 law:[fs(178,"duty to notify"),fs(181,"acquiring control"),fs(182,"increasing control"),fs(185,"assessment"),fs(186,"criteria"),fs(189,"60 working days"),fs(190,"interruption"),fs(191,"duration of approval"),fs("191D","seller’s notice"),fs("191F","offences"),fs("191G","working day")],
 limits:"The legislation site listed changes to this Act that had not yet been added to its text, so check the latest position. We do not know when any notice was filed in this deal. Exemptions for some types of firm are not covered."
},
{
 id:"minority-protection",deal:"goldman-celnor",area:"Private equity",level:"Intermediate",
 title:"Staying in after the sale: protecting a 25% shareholder",
 standfirst:"Inflexion is selling a majority of Celnor to Goldman Sachs Alternatives, but keeping a minority stake. The founder is staying invested too. This lesson asks what a minority holder can and cannot stop, and finds a gap in the law that catches people who hold exactly 25%.",
 outcomes:["Match shareholdings to the resolutions they can pass or block","Explain why the Companies Act leaves a minority exposed","Identify the main protections in a shareholders’ agreement"],
 facts:[
  ["The deal","Goldman Sachs Alternatives has agreed to acquire a majority stake in Celnor Group","Goldman Sachs announcement, October 2026","https://am.gs.com/en-int/advisors/news/press-release/2026/Celnor-Group-Announces-New-Investment-from-Goldman-Sachs-Alternatives"],
  ["Who stays in","Inflexion will be a minority shareholder. The founder and members of management “will remain invested”","Goldman Sachs announcement, October 2026","https://am.gs.com/en-int/advisors/news/press-release/2026/Celnor-Group-Announces-New-Investment-from-Goldman-Sachs-Alternatives"],
  ["Percentages","Not disclosed. The figures in this lesson are invented","CorpLawTracker dossier","https://www.corplawtracker.com/uk/deals/goldman-celnor.html"],
  ["Timing","Expected to close in the first quarter of 2027, subject to regulatory approvals","Goldman Sachs announcement, October 2026","https://am.gs.com/en-int/advisors/news/press-release/2026/Celnor-Group-Announces-New-Investment-from-Goldman-Sachs-Alternatives"]],
 sections:[
  {h:"Why a seller keeps a stake",p:["Selling a majority gives the first investor cash and a return it can show to its own investors. Keeping a stake lets it share in the next stage of growth. The buyer gains too: a seller who stays has a reason to be honest about the business.","The risk is that the seller moves from being in charge to being along for the ride. On Monday it can replace the board. On Tuesday it can be outvoted."]},
  {h:"What the Companies Act gives each side",p:["**More than 50%.** An ordinary resolution needs a simple majority. It can remove a director, whatever that director’s contract says (section 168).","**75% or more.** A special resolution needs at least 75% (section 283). It can change the articles (section 21), which is where many share rights are written.","**More than 25%.** This is enough to stop a special resolution if everyone votes.","**Any holding.** A member can petition the court if the company’s affairs are run in a way that is unfairly prejudicial to its interests (section 994). This is a real protection, but it is slow, public and expensive, and usually arrives after the harm."]},
  {h:"The gap",p:["None of this lets a minority holder stop the ordinary business decisions that change the value of its investment. The board can take on debt, buy a competitor, raise managers’ pay or approve a contract with the majority’s other companies. The articles may not require a shareholder vote on any of them.","So the real protection is in the contract. A shareholders’ agreement is enforceable as a promise between its parties, whatever the voting figures say."]},
  {h:"The usual protections",p:[
   {ul:["**Reserved matters.** A list of steps that need the minority’s consent, such as issuing shares, changing the articles, large borrowing, deals with the majority’s affiliates and changes to the business.","**A board seat or observer.** With a right to papers and notice.","**Information.** Monthly accounts, the budget and access to auditors.","**Anti-dilution.** A right to take part in new share issues, with narrow exceptions. The statutory right in section 561 can be disapplied, and does not cover shares issued for something other than cash.","**Tag-along.** If the majority sells, the minority can sell on the same terms.","**Drag-along.** The majority can force the minority to join a sale of the whole company. The minority negotiates the conditions: a minimum price, cash only, and no business promises to the buyer.","**Exit.** An agreed plan, and a date after which the minority can ask for a sale."]},
   "The majority will want this list to be short. A buyer that pays for control does not want to ask permission to run the company. The negotiation is about which decisions could take value from the minority unfairly, and which are simply management."]}],
 worked:{h:"Worked example: the holder of exactly 25%",
  p:["Suppose the buyer holds 60%, the former owner 25% and the management team 15%. Every share has one vote and everyone votes."],
  steps:[
   ["Who can remove a director?","The buyer alone. 60% passes an ordinary resolution."],
   ["Can the buyer change the articles alone?","No. It needs 75% and has 60%."],
   ["Can it do so with management?","60% + 15% = 75%. The test is **not less than 75%**, so exactly 75% is enough. **The resolution passes.**"],
   ["What did the former owner think it had?","It believed that 25% was a blocking stake. It is not. A block needs **more than** 25%."],
   ["Is management likely to vote with the buyer?","The buyer now sets their pay and incentives. The former owner should assume that they will."],
   ["Fix it.","Ask for 25% plus one share. Better, make changes to the articles a reserved matter in the shareholders’ agreement and give the former owner’s shares class rights in the articles. Then the protection does not depend on a single share, or on later dilution."]],
  conclusion:"One share decided whether the minority could protect its rights. Test the edges of a threshold before you rely on it, and never let a protection rest on a percentage that a new share issue can change."},
 mistake:["Relying on unfair prejudice as the main protection","Section 994 is a remedy, not a veto. The petitioner must show conduct that is both prejudicial **and** unfair. A commercial decision the minority dislikes will not usually be enough. If a step matters to the client, name it in the agreement."],
 law:[ca(21,"changing articles"),ca(168,"removing directors"),ca(283,"special resolutions"),ca(561,"pre-emption"),ca(994,"unfair prejudice")],
 limits:"Nothing here describes the actual terms agreed for Celnor. The parties have not published the percentages or the shareholders’ agreement."
},
{
 id:"public-lender-subsidy",deal:"abp-term-facility",area:"Infrastructure finance",level:"Advanced",
 title:"When the lender is the state: is a loan a subsidy?",
 standfirst:"Associated British Ports borrowed £300m in June 2026. Two thirds came from the National Wealth Fund, which is owned by the government. This lesson shows how a lawyer tests whether public lending is a subsidy, and what follows if it is.",
 outcomes:["Apply the four-part definition in the Subsidy Control Act 2022","Explain how private lenders help to test market terms","Identify the duties and challenge risks that follow from a subsidy"],
 facts:[
  ["The facility","A £300m term facility for investment across ABP’s ports","Linklaters, June 2026","https://www.linklaters.com/en/about-us/news-and-deals/deals/2026/june/linklaters-advices-abp"],
  ["Who lends","National Wealth Fund £200m. A private banking group £100m: Bank of America, Lloyds and NatWest","Linklaters, June 2026","https://www.linklaters.com/en/about-us/news-and-deals/deals/2026/june/linklaters-advices-abp"],
  ["Different terms","The Fund describes its loan as a “longer tenor facility”, matched to the life of the projects","National Wealth Fund, June 2026","https://www.nationalwealthfund.org.uk/news-and-publications/news/national-wealth-fund-backs-major-port-infrastructure-projects-with-200m-commitment-to-abp/"],
  ["The Fund’s pricing rule","Prices should reflect risk, recognising that it can offer finance on concessional terms where appropriate, and must comply with subsidy control rules","Framework document, section 23.3","https://www.gov.uk/government/publications/national-wealth-fund-framework-document/framework-document-national-wealth-fund"]],
 sections:[
  {h:"Why the question matters",p:["A subsidy is not unlawful in itself. Public bodies give them every day. But a subsidy brings duties, a public record and a right for others to challenge it. If a lender finds out after signing that its public co-lender should not have lent on those terms, the whole funding plan is at risk. So the question belongs in the first week of the deal and not the last."]},
  {h:"The four-part test",p:["Under section 2(1) of the Subsidy Control Act 2022, a subsidy is financial assistance that:",
   {ul:["is given, directly or indirectly, **from public resources by a public authority**","**confers an economic advantage** on one or more enterprises","is **specific**, so that it benefits one or more enterprises over others","has, or is capable of having, **an effect** on competition or investment in the UK, or on trade or investment between the UK and another country"]},
   "All four must be met. Section 2(2) says that a loan can be financial assistance."]},
  {h:"The part that decides most loans",p:["Section 3(2) says that there is no economic advantage unless the benefit is on terms **more favourable than the terms that might reasonably have been expected to be available on the market**. This is often called the commercial market operator principle.","A public loan at a real market price is therefore not a subsidy, even though the money is public. A loan at a lower price, for a longer period, with weaker security or lighter covenants than the market would accept may be one."]},
  {h:"If it is a subsidy",p:["**Before giving it,** the authority must consider the subsidy control principles and must not go ahead unless it takes the view that the subsidy is consistent with them (section 12).","**Afterwards,** it must normally put an entry in the public database. For a loan the limit is three months from confirmation of the decision (section 33).","**An interested party** can ask the Competition Appeal Tribunal to review the decision (section 70). The Tribunal applies judicial review principles. The basic time limit is one month, usually beginning with the date of the database entry (Competition Appeal Tribunal Rules, rule 98A). Asking the authority for information can change the start date."]}],
 worked:{h:"Worked example: testing a £200m public loan",
  p:["The interest rates here are invented. The real rates have not been published. Suppose the public lender charges 5.5% for 15 years, and the banks charge 5.75% for 7 years."],
  steps:[
   ["Public resources?","The lender is owned by the government and uses public money. Assume this is met."],
   ["Specific?","The loan goes to one borrower. Met."],
   ["Capable of an effect on competition or investment?","The borrower competes with other ports for cargo and investment. Likely to be met."],
   ["Advantage: start with the wrong comparison.","5.5% against 5.75% looks like a small discount. But the loans have different lengths. A lender usually charges more to be repaid later, so the banks’ rate for 7 years does not show the market rate for 15."],
   ["Advantage: find the right comparison.","Suppose independent evidence shows that private lenders would want 6.25% for 15 years on the same security. The benefit is 0.75%. On £200m that is **£1.5m a year** before any repayment."],
   ["Conclude.","On those invented facts there is an advantage, and the loan is probably a subsidy. If the evidence showed 5.5% for 15 years, it would not be."]],
  conclusion:"The presence of commercial banks is useful evidence, but only for the terms they accepted. The more the public loan differs from theirs, the less their participation proves."},
 mistake:["“The banks came in alongside, so it cannot be a subsidy”","Co-lending proves market terms only if the terms are the same: equal ranking, the same length, the same price and the same rights. The Fund itself describes its loan as longer. That does not show that it is a subsidy. It does mean that someone needed to compare the terms and write down the answer."],
 law:[sc(2,"definition"),sc(3,"economic advantage"),sc(4,"specific"),sc(12,"principles"),sc(33,"database"),sc(70,"review"),leg("Competition Appeal Tribunal Rules 2015, rule 98A","uksi/2015/1648/rule/98A","12 December 2025")],
 limits:"We have not seen the ABP loan agreement or any subsidy analysis for it. Nothing in this lesson suggests that the loan is a subsidy or that anyone has challenged it."
}
];

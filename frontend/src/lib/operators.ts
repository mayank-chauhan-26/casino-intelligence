export type Operator={slug:string;name:string;type:string;secondary?:string;url:string;initials:string;summary:string};
export const operators:Operator[]=[
{slug:"stake",name:"Stake",type:"Crypto casino",secondary:"Sports betting",url:"https://stake.com/",initials:"ST",summary:"Crypto-oriented gambling platform. Regulatory permissions, ownership, player protection and payment claims await independent review."},
{slug:"chumba-casino",name:"Chumba Casino",type:"Sweepstakes",url:"https://www.chumbacasino.com/",initials:"CH",summary:"Sweepstakes casino platform. Eligibility rules, prize redemption terms and jurisdiction restrictions await verification."},
{slug:"betmgm",name:"BetMGM",type:"Real-money casino",secondary:"Sportsbook",url:"https://www.betmgm.com/",initials:"BM",summary:"Real-money casino and sportsbook brand. Licensing and availability must be checked separately for each jurisdiction."},
{slug:"bet365",name:"bet365",type:"Sportsbook",secondary:"Real-money casino",url:"https://www.bet365.com/",initials:"B3",summary:"Sports betting and casino brand. Product availability, payment methods and licensing differ by market and require country-level verification."},
{slug:"polymarket",name:"Polymarket",type:"Prediction market",url:"https://polymarket.com/",initials:"PM",summary:"Event-based prediction market. This is not classified as an online casino; market access and regulatory treatment require jurisdiction-specific review."}
];
export const categories=["All platforms","Real-money casino","Crypto casino","Sweepstakes","Social casino","Sportsbook","Prediction market","Poker","Bingo","Esports","Lottery","Live dealer"] as const;
export const benchmarks=[
{name:"Casino Guru",focus:"Casino safety and complaints",url:"https://casino.guru/casino-reviews"},
{name:"AskGamblers",focus:"Player complaints and reputation",url:"https://www.askgamblers.com/online-casinos/reviews"},
{name:"Casino.org",focus:"Editorial casino assessment",url:"https://www.casino.org/how-we-rate/"},
{name:"Casinomeister",focus:"Accreditation and rogue warnings",url:"https://www.casinomeister.com/online-casinos/accredited/"},
{name:"Gambling.com",focus:"Country-specific review research",url:"https://www.gambling.com/in/online-casinos/reviews"}
];
export const ratingWeights=[["Licensing & regulation",20],["Player safety & fairness",20],["Payment reliability",15],["Reputation & complaints",15],["Transparency of terms",10],["Responsible gambling",10],["Customer support",5],["User experience",5]] as const;

export const plans = Object.freeze([
  {
    "id": "day",
    "name": "24 horas",
    "days": 1,
    "essential": 19,
    "unlimited": 29
  },
  {
    "id": "week",
    "name": "Semanal",
    "days": 7,
    "essential": 39,
    "unlimited": 59
  },
  {
    "id": "fortnight",
    "name": "Quincenal",
    "days": 15,
    "essential": 59,
    "unlimited": 89
  },
  {
    "id": "month",
    "name": "Mensual",
    "days": 30,
    "essential": 89,
    "unlimited": 129
  },
  {
    "id": "intensive",
    "name": "Cuatrimestral",
    "days": 120,
    "essential": 199,
    "unlimited": 299
  },
  {
    "id": "season",
    "name": "Full Season",
    "days": 180,
    "essential": 249,
    "unlimited": 379
  },
  {
    "id": "annual",
    "name": "Anual",
    "days": 365,
    "essential": 449,
    "unlimited": 599
  }
].map(Object.freeze));
export const commerceEnabled = false;
export function quote(id,tier){
 if(!['essential','unlimited'].includes(tier)) throw new RangeError('Invalid tier');
 const plan=plans.find(p=>p.id===id);
 if(!plan) throw new RangeError('Invalid plan');
 return Object.freeze({id,tier,days:plan.days,amount:plan[tier],currency:'MXN',checkoutEnabled:false});
}
